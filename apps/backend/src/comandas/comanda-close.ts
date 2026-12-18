import type { Prisma } from '@prisma/client';
import { ASSISTANT_ROLE_NAME } from '../identity/assistant-role';
import { recordAudit } from '../common/audit-log';
import { fromCents, toCents } from '../common/money';
import { applyStockDelta, StockError } from '../catalog/products/stock';
import type { TenantPrismaClient } from '../database/types';
import { recordCashMovement, type CashMethod } from '../financial/cash-ledger';
import { CreditError, lockClient, recordCreditMovement } from '../financial/client-credit';
import {
  categoryChain,
  computeCommission,
  resolveCommissionRule,
  type RuleLite,
} from '../financial/commission-resolver';
import { bridalAssistantAccrualsTx } from '../bridal/bridal-assistant';
import { loadCategoryParents } from '../identity/member-categories';
import { CLIENT_CREDIT_METHOD, computeComandaTotals, coveredCents } from './comanda-math';
import { ComandaError, recalcComandaTotal } from './comanda-items';
import { isTrialSettledAtEvent, splitTrialCommission } from './comanda-trial-link';

type LockedComanda = {
  id: string;
  code: string;
  status: string;
  client_id: string;
  close_cycle: number;
  total: Prisma.Decimal;
};

async function lockComanda(tx: TenantPrismaClient, comandaId: string): Promise<LockedComanda> {
  const rows = await tx.$queryRaw<LockedComanda[]>`
    SELECT id, code, status, client_id, close_cycle, total
      FROM comandas WHERE id = ${comandaId}::uuid FOR UPDATE`;
  const c = rows[0];
  if (!c) throw new ComandaError('NOT_FOUND', 'Comanda não encontrada.', 'id');
  return c;
}

const brl = (cents: number) => fromCents(cents).replace('.', ',');

/**
 * Itens do dia da noiva (coberto por contrato) cuja cliente tem teste incluso do mesmo serviço no
 * grupo: esses levam a outra metade da comissão (261124). Teste cancelado ou falta não divide.
 */
async function eventItemsWithIncludedTrial(
  tx: TenantPrismaClient,
  items: {
    id: string;
    kind: string;
    contractId: string | null;
    appointment: {
      purpose: string | null;
      clientId: string;
      bridalGroupId: string | null;
      serviceId: string;
    } | null;
  }[],
): Promise<Set<string>> {
  const out = new Set<string>();
  for (const item of items) {
    const a = item.appointment;
    if (item.kind !== 'service' || !item.contractId || !a || !a.bridalGroupId) continue;
    if (a.purpose === 'trial') continue;
    const trial = await tx.appointment.findFirst({
      where: {
        bridalGroupId: a.bridalGroupId,
        clientId: a.clientId,
        serviceId: a.serviceId,
        purpose: 'trial',
        status: { notIn: ['cancelled', 'no_show'] },
        OR: [{ contractId: { not: null } }, { comandaItems: { some: { contractId: { not: null } } } }],
      },
      select: { id: true },
    });
    if (trial) out.add(item.id);
  }
  return out;
}

/**
 * Fechamento financeiro atômico (D-12). Roda inteiro na transação do chamador
 * (`runWithTenant` com timeout maior); qualquer erro lançado desfaz tudo.
 * Idempotente: o FOR UPDATE + status 'open' faz o segundo fechamento falhar
 * com COMANDA_NOT_OPEN.
 */
/**
 * `now` = instante do atendimento: faturamento (closed_at) e comissão entram nele
 * (quick 261124-k9b). O caixa NÃO: cada linha de pagamento entra no caixa na sua
 * própria data (`comanda_payments.paid_at`, quick 261209-pgt).
 */
export async function closeComandaTx(
  tx: TenantPrismaClient,
  orgId: string,
  memberId: string,
  comandaId: string,
  now = new Date(),
  tz = 'America/Sao_Paulo',
): Promise<void> {
  const comanda = await lockComanda(tx, comandaId);
  if (comanda.status !== 'open') {
    throw new ComandaError('COMANDA_NOT_OPEN', 'A comanda não está aberta.', 'id');
  }

  const items = await tx.comandaItem.findMany({
    where: { comandaId },
    include: {
      service: { select: { categoryId: true } },
      appointment: {
        select: { purpose: true, clientId: true, bridalGroupId: true, serviceId: true },
      },
    },
    orderBy: { createdAt: 'asc' },
  });
  if (items.length === 0) {
    throw new ComandaError('EMPTY_COMANDA', 'Adicione ao menos um item.', 'id');
  }
  await recalcComandaTotal(tx, comandaId);
  const [{ total }] = await tx.$queryRaw<{ total: Prisma.Decimal }[]>`
    SELECT total FROM comandas WHERE id = ${comandaId}::uuid`;
  const payments = await tx.comandaPayment.findMany({ where: { comandaId } });
  // D-08: itens cobertos por contrato não são cobrados; estoque e comissão seguem em TODOS os itens.
  const covered = coveredCents(
    items.map((i) => ({ totalCents: toCents(i.total), contractId: i.contractId })),
  );
  const totals = computeComandaTotals(
    toCents(total) - covered,
    payments.map((p) => ({ method: p.method, cents: toCents(p.amount) })),
  );
  if (totals.error === 'INSUFFICIENT_PAYMENT') {
    throw new ComandaError(
      'INSUFFICIENT_PAYMENT',
      `Falta R$ ${brl(totals.remainingCents)} para fechar.`,
      'id',
    );
  }
  if (totals.error === 'INVALID_CHANGE') {
    throw new ComandaError('INVALID_CHANGE', 'O troco só pode sair de pagamento em dinheiro.', 'id');
  }

  const cycle = comanda.close_cycle + 1;

  // Crédito do cliente (ordem de locks: comanda -> cliente)
  if (totals.creditCents > 0) {
    await lockClient(tx, comanda.client_id);
    await recordCreditMovement(tx, {
      orgId,
      clientId: comanda.client_id,
      amountCents: -totals.creditCents,
      kind: 'consumption',
      comandaId,
      cycle,
      createdBy: memberId,
    });
  }

  // Estoque (ordenado por produto: evita deadlock entre fechamentos paralelos)
  const productQty = new Map<string, number>();
  for (const i of items) {
    if (i.kind === 'product' && i.productId) {
      productQty.set(i.productId, (productQty.get(i.productId) ?? 0) + i.quantity);
    }
  }
  for (const productId of [...productQty.keys()].sort()) {
    await applyStockDelta(tx, {
      orgId,
      productId,
      delta: -(productQty.get(productId) as number),
      type: 'sale',
      reason: `Venda ${comanda.code}`,
      performedBy: memberId,
      comandaId,
    });
  }

  // Comissão (snapshot imutável; D-23 preço cheio, D-24 sem regra = 0 + aviso)
  const ruleRows = await tx.commissionRule.findMany({ where: { deletedAt: null } });
  const rules: RuleLite[] = ruleRows.map((r) => ({
    id: r.id,
    scopeType: r.scopeType as RuleLite['scopeType'],
    kind: r.kind as RuleLite['kind'],
    value: r.value.toString(),
    memberId: r.memberId,
    serviceId: r.serviceId,
    categoryId: r.categoryId,
    productId: r.productId,
    deletedAt: r.deletedAt,
  }));
  const parents = await loadCategoryParents(tx);
  const eventsWithTrial = await eventItemsWithIncludedTrial(tx, items);
  // Fase 11 G-01: Assistente recebe só a diária (abaixo), nunca comissão de serviço — protege itens antigos de quem virou Assistente.
  const assistantIds = new Set(
    (
      await tx.member.findMany({
        where: {
          id: {
            in: [...new Set(items.map((i) => i.professionalId).filter((x): x is string => !!x))],
          },
          role: { name: ASSISTANT_ROLE_NAME },
        },
        select: { id: true },
      })
    ).map((m) => m.id),
  );
  const records: Prisma.CommissionRecordCreateManyInput[] = items
    .filter((i) => !assistantIds.has(i.professionalId))
    .map((item) => {
    const match = resolveCommissionRule(rules, {
      kind: item.kind === 'product' ? 'product' : 'service',
      memberId: item.professionalId,
      serviceId: item.serviceId,
      productId: item.productId,
      categoryChain: categoryChain(item.service?.categoryId ?? null, parents),
    });
    // Teste incluso no contrato: a comissão da regra é dividida entre o teste e o dia (261124).
    const split: 'trial' | 'event' | null = isTrialSettledAtEvent({
      ...item,
      totalCents: toCents(item.total),
    })
      ? 'trial'
      : eventsWithTrial.has(item.id)
        ? 'event'
        : null;
    const computed = computeCommission(match, {
      listUnitCents: toCents(item.listUnitPrice),
      quantity: item.quantity,
      chargedCents: toCents(item.total),
    });
    const c = split
      ? { ...computed, amountCents: splitTrialCommission(computed.amountCents, split) }
      : computed;
    const rule = match?.rule ?? null;
    return {
      organizationId: orgId,
      comandaId,
      comandaItemId: item.id,
      memberId: item.professionalId,
      kind: 'accrual',
      cycle,
      baseAmount: fromCents(c.baseCents),
      chargedAmount: fromCents(c.chargedCents),
      ruleId: rule?.id ?? null,
      ruleKind: rule?.kind ?? null,
      ruleValue: rule?.value ?? null,
      noRule: c.noRule,
      calculatedAmount: fromCents(c.amountCents),
      ruleSnapshot: {
        ruleId: rule?.id ?? null,
        scopeType: rule?.scopeType ?? null,
        kind: rule?.kind ?? null,
        value: rule?.value ?? null,
        memberId: rule?.memberId ?? null,
        serviceId: rule?.serviceId ?? null,
        categoryId: rule?.categoryId ?? null,
        productId: rule?.productId ?? null,
        matchedCategoryId: match?.matchedCategoryId ?? null,
        baseAmount: fromCents(c.baseCents),
        chargedAmount: fromCents(c.chargedCents),
        listUnitPrice: fromCents(toCents(item.listUnitPrice)),
        quantity: item.quantity,
        itemName: item.nameSnapshot,
        packageId: item.packageId,
        fixedPer: 'unit',
        noRule: c.noRule,
        ...(split === 'trial' ? { settledAtEvent: true } : {}),
        ...(split ? { splitWithTrial: split } : {}),
      },
      calculatedAt: now,
    };
  });
  // 09.1: diária da assistente da noiva (custo interno; não entra no total da comanda)
  records.push(...(await bridalAssistantAccrualsTx(tx, { orgId, comandaId, cycle, now })));
  await tx.commissionRecord.createMany({ data: records });

  // Caixa: cada linha entra no dia em que aquele dinheiro entrou (261209-pgt).
  for (const p of payments) {
    if (p.method === CLIENT_CREDIT_METHOD) continue;
    await recordCashMovement(tx, {
      orgId,
      kind: 'payment_in',
      method: p.method as CashMethod,
      amountCents: toCents(p.amount),
      comandaId,
      clientId: comanda.client_id,
      cycle,
      memberId,
      occurredAt: p.paidAt,
    });
  }
  if (totals.changeCents > 0) {
    // O troco sai do dinheiro: sai do caixa no dia do último pagamento em dinheiro.
    const cashDays = payments
      .filter((p) => p.method === 'cash')
      .map((p) => p.paidAt.getTime());
    await recordCashMovement(tx, {
      orgId,
      kind: 'change_out',
      method: 'cash',
      amountCents: -totals.changeCents,
      comandaId,
      clientId: comanda.client_id,
      cycle,
      memberId,
      occurredAt: cashDays.length > 0 ? new Date(Math.max(...cashDays)) : now,
    });
  }

  await tx.$executeRaw`
    UPDATE comandas
       SET status = 'closed', closed_at = ${now}, closed_by = ${memberId}::uuid,
           close_cycle = ${cycle}, updated_at = now()
     WHERE id = ${comandaId}::uuid`;

  // Só conclui o que já aconteceu: atendimento de um dia POSTERIOR ao fechamento fica
  // como está (261217-exc). Fechar hoje uma comanda de serviço de março não realiza o
  // atendimento de março — virava "último atendimento" no futuro e contava na ficha.
  // A comparação é por DIA local da org: fechar às 14h com atendimento às 14h30 do mesmo
  // dia continua concluindo, que é o caso normal do balcão.
  // Exceção: quem já está EM ANDAMENTO conclui em qualquer data — alguém apertou "iniciar",
  // então o atendimento aconteceu, mesmo que a data agendada esteja à frente.
  await tx.$executeRaw`
    UPDATE appointments
       SET status = 'completed', updated_at = now()
     WHERE comanda_id = ${comandaId}::uuid
       AND status IN ('scheduled', 'confirmed', 'in_progress')
       AND (
         status = 'in_progress'
         OR (starts_at AT TIME ZONE ${tz})::date <= (${now}::timestamptz AT TIME ZONE ${tz})::date
       )`;

  // Auditoria (quick 261209-log): o fechamento é o momento em que o dinheiro
  // entra no caixa. Até agora só a reabertura ficava registrada.
  await recordAudit(tx, {
    orgId,
    actorMemberId: memberId,
    action: 'comanda.close',
    entityType: 'comanda',
    entityId: comandaId,
    metadata: {
      code: comanda.code,
      cycle,
      total: fromCents(toCents(comanda.total)),
      closedAt: now.toISOString(),
    },
  });
}

/**
 * Reabertura auditada (D-08). Tudo é reversão append-only: estoque (return),
 * comissão (reversal negativo), crédito (reopen_refund) e caixa (reversal).
 */
export async function reopenComandaTx(
  tx: TenantPrismaClient,
  orgId: string,
  memberId: string,
  comandaId: string,
  reason: string,
  now = new Date(),
): Promise<void> {
  const why = (reason ?? '').trim();
  if (why.length < 3) {
    throw new ComandaError('REASON_REQUIRED', 'Informe o motivo da reabertura.', 'reason');
  }
  const comanda = await lockComanda(tx, comandaId);
  if (comanda.status !== 'closed') {
    throw new ComandaError('COMANDA_NOT_CLOSED', 'A comanda não está fechada.', 'id');
  }
  const cycle = comanda.close_cycle;

  // Estoque: devolve o líquido vendido por produto
  const nets = await tx.$queryRaw<{ product_id: string; net: bigint }[]>`
    SELECT product_id, SUM(delta)::bigint AS net
      FROM stock_movements WHERE comanda_id = ${comandaId}::uuid
     GROUP BY product_id ORDER BY product_id`;
  for (const n of nets) {
    const net = Number(n.net);
    if (net < 0) {
      await applyStockDelta(tx, {
        orgId,
        productId: n.product_id,
        delta: -net,
        type: 'return',
        reason: `Reabertura ${comanda.code}: ${why}`,
        performedBy: memberId,
        comandaId,
      });
    }
  }

  // Comissão: um reversal por accrual do ciclo (nunca UPDATE)
  const accruals = await tx.commissionRecord.findMany({
    where: { comandaId, cycle, kind: 'accrual', reversedBy: { none: {} } },
  });
  if (accruals.length > 0) {
    await tx.commissionRecord.createMany({
      data: accruals.map((orig) => ({
        organizationId: orgId,
        comandaId,
        comandaItemId: orig.comandaItemId,
        memberId: orig.memberId,
        kind: 'reversal',
        cycle,
        baseAmount: orig.baseAmount,
        chargedAmount: orig.chargedAmount,
        ruleId: orig.ruleId,
        ruleKind: orig.ruleKind,
        ruleValue: orig.ruleValue,
        noRule: orig.noRule,
        ruleSnapshot: orig.ruleSnapshot as Prisma.InputJsonValue,
        calculatedAmount: fromCents(-toCents(orig.calculatedAmount)),
        reversesRecordId: orig.id,
        calculatedAt: now,
      })),
    });
  }

  // Crédito consumido volta
  const [{ used }] = await tx.$queryRaw<{ used: string }[]>`
    SELECT COALESCE(-SUM(amount), 0)::text AS used
      FROM client_credit_movements
     WHERE comanda_id = ${comandaId}::uuid AND cycle = ${cycle} AND kind = 'consumption'`;
  const refundCents = toCents(used);
  if (refundCents > 0) {
    await lockClient(tx, comanda.client_id);
    await recordCreditMovement(tx, {
      orgId,
      clientId: comanda.client_id,
      amountCents: refundCents,
      kind: 'reopen_refund',
      comandaId,
      cycle,
      reason: why,
      createdBy: memberId,
    });
  }

  // Caixa: estorna entradas e troco do ciclo (deposit_in permanece: é crédito do cliente)
  const cash = await tx.cashMovement.findMany({
    where: { comandaId, cycle, kind: { in: ['payment_in', 'change_out'] } },
    orderBy: { createdAt: 'asc' },
  });
  for (const m of cash) {
    await recordCashMovement(tx, {
      orgId,
      kind: 'reversal',
      method: m.method as CashMethod,
      amountCents: -toCents(m.amount),
      comandaId,
      clientId: comanda.client_id,
      cycle,
      memberId,
      occurredAt: now,
      note: `Estorno ${comanda.code}`,
    });
  }

  await tx.$executeRaw`
    UPDATE comandas
       SET status = 'open', closed_at = NULL, closed_by = NULL, updated_at = now()
     WHERE id = ${comandaId}::uuid`;

  await tx.appointment.updateMany({
    where: { comandaId, status: 'completed' },
    data: { status: 'in_progress' },
  });

  await recordAudit(tx, {
    orgId,
    actorMemberId: memberId,
    action: 'comanda.reopen',
    entityType: 'comanda',
    entityId: comandaId,
    reason: why,
    metadata: { cycle, total: fromCents(toCents(comanda.total)), code: comanda.code },
  });
}

export { StockError, CreditError };
