import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromCents, parseMoneyInput, toCents } from '../common/money';
import { TenantContextService } from '../database/tenant-context.service';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 400;
const CASH_LIMIT = 500;
const UNITS = ['day', 'week', 'month'] as const;
type Unit = (typeof UNITS)[number];

const money = (v: string | null | undefined) => fromCents(toCents(v ?? '0'));

// ─── 261222-cpg: pagamento de comissão ────────────────────────────────────────
const PAYMENT_METHODS = ['cash', 'pix', 'credit_card', 'debit_card', 'transfer'] as const;

/** Date do Postgres (coluna `date`, lida como UTC meia-noite) → YYYY-MM-DD. */
const isoDate = (d: Date): string => d.toISOString().slice(0, 10);

export interface FinancialUserError {
  code: string;
  message: string;
  field: string | null;
}
export interface CommissionPaymentPayload {
  payment: unknown;
  errors: FinancialUserError[];
}
const err = (code: string, message: string, field: string | null = null) => ({
  payment: null,
  errors: [{ code, message, field }],
});

export function validateRange(from: string, to: string): void {
  if (!DATE_RE.test(from) || !DATE_RE.test(to) || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to))) {
    throw new BadRequestException('Datas devem estar no formato AAAA-MM-DD.');
  }
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  if (days <= 0) {
    throw new BadRequestException('A data inicial deve ser anterior à data final.');
  }
  if (days > MAX_RANGE_DAYS) {
    throw new BadRequestException(`O período máximo é de ${MAX_RANGE_DAYS} dias.`);
  }
}

type Tx = Parameters<Parameters<TenantContextService['runWithTenant']>[1]>[0];

/** Fuso da org (coluna NOT NULL com default; o fallback cobre só org inexistente). */
export async function orgTimezone(tx: Tx, orgId: string): Promise<string> {
  const org = await tx.organization.findUnique({ where: { id: orgId } });
  return org?.timezone ?? 'America/Sao_Paulo';
}

@Injectable()
export class FinancialService {
  constructor(private readonly tenant: TenantContextService) {}

  private async timezone(tx: Tx, orgId: string): Promise<string> {
    return orgTimezone(tx, orgId);
  }

  /** Dashboard D-22: Faturado (competência) + Recebido (caixa) por bucket e por método. */
  async summary(orgId: string, from: string, to: string, granularity: string) {
    validateRange(from, to);
    if (!(UNITS as readonly string[]).includes(granularity)) {
      throw new BadRequestException('Granularidade inválida (use day, week ou month).');
    }
    const unit = granularity as Unit;
    // `unit` vem do whitelist acima; Prisma.raw é seguro aqui.
    const u = Prisma.raw(`'${unit}'`);
    const step = Prisma.raw(`INTERVAL '1 ${unit}'`);

    return this.tenant.runWithTenant(orgId, async (tx) => {
      const tz = await this.timezone(tx, orgId);
      const rows = await tx.$queryRaw<
        {
          bucket: string;
          billed: string;
          billed_contracts: string;
          billed_comandas: string;
          received: string;
          n: number;
        }[]
      >`
        WITH series AS (
          SELECT gs::date AS bucket
            FROM generate_series(
                   date_trunc(${u}, ${from}::date::timestamp)::date,
                   (${to}::date - 1),
                   ${step}) gs
        ), billed_comandas AS (
          -- D-14/D-25: só a parte NÃO coberta por contrato; ticket conta só a pagar > 0
          SELECT date_trunc(${u}, c.closed_at AT TIME ZONE ${tz})::date AS bucket,
                 SUM(c.total - COALESCE(cov.v, 0)) AS v,
                 COUNT(*) FILTER (WHERE c.total - COALESCE(cov.v, 0) > 0) AS n
            FROM comandas c
            LEFT JOIN LATERAL (SELECT SUM(i.total) AS v FROM comanda_items i
                                WHERE i.comanda_id = c.id AND i.contract_id IS NOT NULL) cov ON true
           WHERE c.status = 'closed'
             AND c.closed_at >= (${from}::date)::timestamp AT TIME ZONE ${tz}
             AND c.closed_at <  (${to}::date)::timestamp AT TIME ZONE ${tz}
           GROUP BY 1
        ), billed_contracts AS (
          -- D-14: pagamentos de contrato (assinados) por data de pagamento
          SELECT date_trunc(${u}, p.paid_at AT TIME ZONE ${tz})::date AS bucket,
                 SUM(p.amount) AS v
            FROM contract_payments p
           WHERE p.paid_at >= (${from}::date)::timestamp AT TIME ZONE ${tz}
             AND p.paid_at <  (${to}::date)::timestamp AT TIME ZONE ${tz}
           GROUP BY 1
        ), received AS (
          SELECT date_trunc(${u}, occurred_at AT TIME ZONE ${tz})::date AS bucket,
                 SUM(amount) AS v
            FROM cash_movements
           WHERE occurred_at >= (${from}::date)::timestamp AT TIME ZONE ${tz}
             AND occurred_at <  (${to}::date)::timestamp AT TIME ZONE ${tz}
           GROUP BY 1
        )
        SELECT s.bucket::text AS bucket,
               (COALESCE(bc.v, 0) + COALESCE(bk.v, 0))::text AS billed,
               COALESCE(bk.v, 0)::text AS billed_contracts,
               COALESCE(bc.v, 0)::text AS billed_comandas,
               COALESCE(r.v, 0)::text AS received,
               COALESCE(bc.n, 0)::int AS n
          FROM series s
          LEFT JOIN billed_comandas bc USING (bucket)
          LEFT JOIN billed_contracts bk USING (bucket)
          LEFT JOIN received r USING (bucket)
         ORDER BY s.bucket`;

      const methods = await tx.$queryRaw<{ method: string; total: string }[]>`
        SELECT method, SUM(amount)::text AS total
          FROM cash_movements
         WHERE occurred_at >= (${from}::date)::timestamp AT TIME ZONE ${tz}
           AND occurred_at <  (${to}::date)::timestamp AT TIME ZONE ${tz}
         GROUP BY method
        HAVING SUM(amount) <> 0
         ORDER BY SUM(amount) DESC, method`;

      const comm = await tx.$queryRaw<{ total: string }[]>`
        SELECT COALESCE(SUM(calculated_amount), 0)::text AS total
          FROM commission_records
         WHERE calculated_at >= (${from}::date)::timestamp AT TIME ZONE ${tz}
           AND calculated_at <  (${to}::date)::timestamp AT TIME ZONE ${tz}`;
      // 261222-cpg: saída, em total próprio — receivedTotal (caixa) segue intocado
      const commPaid = await tx.$queryRaw<{ total: string }[]>`
        SELECT COALESCE(SUM(amount), 0)::text AS total
          FROM commission_payments
         WHERE paid_on >= ${from}::date
           AND paid_on <  ${to}::date`;

      let billedCents = 0;
      let billedComandasCents = 0;
      let contractBilledCents = 0;
      let receivedCents = 0;
      let closed = 0;
      const buckets = rows.map((r) => {
        billedCents += toCents(r.billed);
        billedComandasCents += toCents(r.billed_comandas);
        contractBilledCents += toCents(r.billed_contracts);
        receivedCents += toCents(r.received);
        closed += Number(r.n);
        return {
          bucketStart: r.bucket,
          billed: money(r.billed),
          billedContracts: money(r.billed_contracts),
          received: money(r.received),
          closedComandas: Number(r.n),
        };
      });

      return {
        from,
        to,
        timezone: tz,
        granularity: unit,
        billedTotal: fromCents(billedCents),
        contractBilledTotal: fromCents(contractBilledCents),
        receivedTotal: fromCents(receivedCents),
        closedComandas: closed,
        averageTicket: fromCents(closed ? Math.round(billedComandasCents / closed) : 0),
        commissionsTotal: money(comm[0]?.total),
        commissionsPaidTotal: money(commPaid[0]?.total),
        buckets,
        receivedByMethod: methods.map((m) => ({ method: m.method, total: money(m.total) })),
      };
    });
  }

  async cashMovements(orgId: string, from: string, to: string) {
    validateRange(from, to);
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const tz = await this.timezone(tx, orgId);
      const rows = await tx.$queryRaw<
        {
          id: string;
          kind: string;
          method: string;
          amount: string;
          occurred_at: Date;
          comanda_id: string | null;
          comanda_code: string | null;
          contract_id: string | null;
          contract_code: string | null;
          appointment_id: string | null;
          client_name: string | null;
          note: string | null;
        }[]
      >`
        SELECT m.id, m.kind, m.method, m.amount::text AS amount, m.occurred_at,
               m.comanda_id, c.code AS comanda_code, m.appointment_id,
               m.contract_id, k.code AS contract_code,
               cl.full_name AS client_name, m.note
          FROM cash_movements m
          LEFT JOIN comandas c ON c.id = m.comanda_id
          LEFT JOIN contracts k ON k.id = m.contract_id
          LEFT JOIN clients cl ON cl.id = m.client_id
         WHERE m.occurred_at >= (${from}::date)::timestamp AT TIME ZONE ${tz}
           AND m.occurred_at <  (${to}::date)::timestamp AT TIME ZONE ${tz}
         ORDER BY m.occurred_at DESC, m.id DESC
         LIMIT ${CASH_LIMIT}`;
      return rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        method: r.method,
        amount: money(r.amount),
        occurredAt: r.occurred_at,
        comandaId: r.comanda_id,
        comandaCode: r.comanda_code,
        contractId: r.contract_id,
        contractCode: r.contract_code,
        appointmentId: r.appointment_id,
        clientName: r.client_name,
        note: r.note,
      }));
    });
  }

  /** Sempre exibe o snapshot da regra (Pitfall 9): nunca junta com commission_rules. */
  async commissionRecords(
    orgId: string,
    a: { from: string; to: string; memberId?: string | null },
  ) {
    validateRange(a.from, a.to);
    const memberId = a.memberId ?? null;
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const tz = await this.timezone(tx, orgId);
      const rows = await tx.$queryRaw<
        {
          id: string;
          comanda_id: string;
          comanda_code: string;
          comanda_item_id: string;
          member_id: string;
          member_name: string;
          kind: string;
          cycle: number;
          item_name: string | null;
          base_amount: string;
          charged_amount: string;
          rule_kind: string | null;
          rule_value: string | null;
          no_rule: boolean;
          calculated_amount: string;
          reversed: boolean;
          rule_snapshot: string;
          calculated_at: Date;
          client_name: string | null;
          service_date: Date;
          bridal_trial_included: boolean;
          trial_date: Date | null;
          reverses_record_id: string | null;
          contract_id: string | null;
        }[]
      >`
        SELECT cr.id, cr.comanda_id, c.code AS comanda_code, cr.comanda_item_id,
               cr.member_id, mb.display_name AS member_name, cr.kind, cr.cycle,
               cr.rule_snapshot->>'itemName' AS item_name,
               cr.base_amount::text AS base_amount,
               cr.charged_amount::text AS charged_amount,
               cr.rule_kind, cr.rule_value::text AS rule_value, cr.no_rule,
               cr.calculated_amount::text AS calculated_amount,
               EXISTS (SELECT 1 FROM commission_records r
                        WHERE r.reverses_record_id = cr.id) AS reversed,
               cr.rule_snapshot::text AS rule_snapshot, cr.calculated_at,
               cl.full_name AS client_name,
               COALESCE(ap.starts_at, c.opened_at) AS service_date,
               (ap.purpose = 'trial' AND ci.contract_id IS NOT NULL) IS TRUE AS bridal_trial_included,
               CASE WHEN ap.purpose IS DISTINCT FROM 'trial' AND ci.contract_id IS NOT NULL
                         AND ap.bridal_group_id IS NOT NULL THEN
                 (SELECT MIN(t.starts_at) FROM appointments t
                   WHERE t.bridal_group_id = ap.bridal_group_id
                     AND t.client_id = ap.client_id
                     AND t.purpose = 'trial'
                     AND t.status <> 'cancelled')
               END AS trial_date,
               cr.reverses_record_id, ci.contract_id
          FROM commission_records cr
          JOIN comandas c ON c.id = cr.comanda_id
          JOIN members mb ON mb.id = cr.member_id
          LEFT JOIN clients cl ON cl.id = c.client_id
          LEFT JOIN comanda_items ci ON ci.id = cr.comanda_item_id
          LEFT JOIN appointments ap ON ap.id = ci.appointment_id
         WHERE cr.calculated_at >= (${a.from}::date)::timestamp AT TIME ZONE ${tz}
           AND cr.calculated_at <  (${a.to}::date)::timestamp AT TIME ZONE ${tz}
           AND (${memberId}::uuid IS NULL OR cr.member_id = ${memberId}::uuid)
         ORDER BY cr.calculated_at DESC, cr.id DESC`;
      return rows.map((r) => ({
        id: r.id,
        comandaId: r.comanda_id,
        comandaCode: r.comanda_code,
        comandaItemId: r.comanda_item_id,
        memberId: r.member_id,
        memberName: r.member_name,
        kind: r.kind,
        cycle: r.cycle,
        itemName: r.item_name ?? '',
        baseAmount: money(r.base_amount),
        chargedAmount: money(r.charged_amount),
        ruleKind: r.rule_kind,
        ruleValue: r.rule_value,
        noRule: r.no_rule,
        calculatedAmount: money(r.calculated_amount),
        reversed: r.reversed,
        ruleSnapshot: r.rule_snapshot,
        calculatedAt: r.calculated_at,
        clientName: r.client_name,
        serviceDate: r.service_date,
        bridalTrialIncluded: r.bridal_trial_included,
        trialDate: r.trial_date,
        reversesRecordId: r.reverses_record_id,
        contractId: r.contract_id,
      }));
    });
  }

  async commissionTotals(
    orgId: string,
    a: { from: string; to: string; memberId?: string | null },
  ) {
    validateRange(a.from, a.to);
    const memberId = a.memberId ?? null;
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const tz = await this.timezone(tx, orgId);
      // 261222-cpg: ganho e pago vêm de tabelas diferentes e com datas diferentes
      // (comissão por calculated_at, pagamento por paid_on). A união dos dois
      // conjuntos de profissionais garante que quem só recebeu no período — pagamento
      // em janeiro do que rendeu em dezembro — continue aparecendo na lista.
      const rows = await tx.$queryRaw<
        {
          member_id: string;
          member_name: string;
          member_phone: string | null;
          total: string;
          records: number;
          no_rule: number;
          paid: string;
        }[]
      >`
        WITH recs AS (
          SELECT cr.member_id,
                 SUM(cr.calculated_amount) AS total,
                 (COUNT(*) FILTER (
                    WHERE cr.kind = 'accrual'
                      AND NOT EXISTS (SELECT 1 FROM commission_records r
                                       WHERE r.reverses_record_id = cr.id)
                      AND NOT ((ap.purpose = 'trial' AND ci.contract_id IS NOT NULL) IS TRUE)
                  ))::int AS records,
                 (COUNT(*) FILTER (
                    WHERE cr.no_rule AND cr.kind = 'accrual'
                      AND NOT EXISTS (SELECT 1 FROM commission_records r
                                       WHERE r.reverses_record_id = cr.id)))::int AS no_rule
            FROM commission_records cr
            LEFT JOIN comanda_items ci ON ci.id = cr.comanda_item_id
            LEFT JOIN appointments ap ON ap.id = ci.appointment_id
           WHERE cr.calculated_at >= (${a.from}::date)::timestamp AT TIME ZONE ${tz}
             AND cr.calculated_at <  (${a.to}::date)::timestamp AT TIME ZONE ${tz}
             AND (${memberId}::uuid IS NULL OR cr.member_id = ${memberId}::uuid)
           GROUP BY cr.member_id
        ), pays AS (
          SELECT cp.member_id, SUM(cp.amount) AS paid
            FROM commission_payments cp
           WHERE cp.paid_on >= ${a.from}::date
             AND cp.paid_on <  ${a.to}::date
             AND (${memberId}::uuid IS NULL OR cp.member_id = ${memberId}::uuid)
           GROUP BY cp.member_id
        ), ids AS (
          SELECT member_id FROM recs
          UNION
          SELECT member_id FROM pays
        )
        SELECT ids.member_id, mb.display_name AS member_name, mb.phone AS member_phone,
               COALESCE(recs.total, 0)::text AS total,
               COALESCE(recs.records, 0)::int AS records,
               COALESCE(recs.no_rule, 0)::int AS no_rule,
               COALESCE(pays.paid, 0)::text AS paid
          FROM ids
          JOIN members mb ON mb.id = ids.member_id
          LEFT JOIN recs ON recs.member_id = ids.member_id
          LEFT JOIN pays ON pays.member_id = ids.member_id
         ORDER BY mb.display_name`;
      return rows.map((r) => {
        const total = toCents(r.total);
        const paid = toCents(r.paid);
        return {
          memberId: r.member_id,
          memberName: r.member_name,
          memberPhone: r.member_phone,
          total: money(r.total),
          records: r.records,
          noRuleCount: r.no_rule,
          paidTotal: money(r.paid),
          // negativo quando se pagou mais do que o período rendeu (adiantamento)
          openTotal: fromCents(total - paid),
        };
      });
    });
  }
  // ─── 261222-cpg: pagamento de comissão à profissional ───────────────────────

  /** Pagamentos com data no período; o estorno aparece como linha negativa própria. */
  async commissionPayments(
    orgId: string,
    a: { from: string; to: string; memberId?: string | null },
  ) {
    validateRange(a.from, a.to);
    const memberId = a.memberId ?? null;
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const rows = await tx.$queryRaw<
        {
          id: string;
          member_id: string;
          member_name: string;
          amount: string;
          paid_on: Date;
          method: string;
          note: string | null;
          reverses_payment_id: string | null;
          reversed: boolean;
          created_by_name: string | null;
          created_at: Date;
        }[]
      >`
        SELECT cp.id, cp.member_id, mb.display_name AS member_name,
               cp.amount::text AS amount, cp.paid_on, cp.method, cp.note,
               cp.reverses_payment_id,
               EXISTS (SELECT 1 FROM commission_payments r
                        WHERE r.reverses_payment_id = cp.id) AS reversed,
               cb.display_name AS created_by_name, cp.created_at
          FROM commission_payments cp
          JOIN members mb ON mb.id = cp.member_id
          LEFT JOIN members cb ON cb.id = cp.created_by
         WHERE cp.paid_on >= ${a.from}::date
           AND cp.paid_on <  ${a.to}::date
           AND (${memberId}::uuid IS NULL OR cp.member_id = ${memberId}::uuid)
         ORDER BY cp.paid_on DESC, cp.created_at DESC`;
      return rows.map((r) => ({
        id: r.id,
        memberId: r.member_id,
        memberName: r.member_name,
        amount: money(r.amount),
        paidOn: isoDate(r.paid_on),
        method: r.method,
        note: r.note,
        reversesPaymentId: r.reverses_payment_id,
        reversed: r.reversed,
        createdByName: r.created_by_name,
        createdAt: r.created_at,
      }));
    });
  }

  async recordCommissionPayment(
    orgId: string,
    actorMemberId: string,
    input: {
      memberId: string;
      amount: string;
      paidOn?: string | null;
      method: string;
      note?: string | null;
    },
  ): Promise<CommissionPaymentPayload> {
    const cents = parseMoneyInput(input.amount);
    if (cents === null || cents <= 0) {
      return err('AMOUNT_INVALID', 'Informe um valor maior que zero.', 'amount');
    }
    if (!(PAYMENT_METHODS as readonly string[]).includes(input.method)) {
      return err('METHOD_INVALID', 'Forma de pagamento inválida.', 'method');
    }
    if (input.paidOn && !DATE_RE.test(input.paidOn)) {
      return err('DATE_INVALID', 'Data do pagamento inválida.', 'paidOn');
    }
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const member = await tx.member.findFirst({
        where: { id: input.memberId, deletedAt: null },
        select: { id: true },
      });
      if (!member) {
        return err('MEMBER_NOT_FOUND', 'Profissional não encontrada.', 'memberId');
      }
      const paidOn = input.paidOn ?? (await this.orgToday(tx, orgId));
      const row = await tx.commissionPayment.create({
        data: {
          organizationId: orgId,
          memberId: input.memberId,
          amount: fromCents(cents),
          paidOn: new Date(`${paidOn}T00:00:00.000Z`),
          method: input.method,
          note: input.note?.trim() || null,
          createdBy: actorMemberId,
        },
      });
      return { payment: await this.loadPayment(tx, row.id), errors: [] };
    });
  }

  /** Estorno: linha negativa apontando para a original. Não se reescreve dinheiro. */
  async reverseCommissionPayment(
    orgId: string,
    actorMemberId: string,
    input: { paymentId: string; note?: string | null },
  ): Promise<CommissionPaymentPayload> {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const original = await tx.commissionPayment.findFirst({
        where: { id: input.paymentId },
      });
      if (!original) {
        return err('PAYMENT_NOT_FOUND', 'Pagamento não encontrado.', 'paymentId');
      }
      if (original.reversesPaymentId) {
        return err('ALREADY_REVERSAL', 'Este lançamento já é um estorno.', 'paymentId');
      }
      const existing = await tx.commissionPayment.findFirst({
        where: { reversesPaymentId: original.id },
        select: { id: true },
      });
      if (existing) {
        return err('ALREADY_REVERSED', 'Este pagamento já foi estornado.', 'paymentId');
      }
      const row = await tx.commissionPayment.create({
        data: {
          organizationId: orgId,
          memberId: original.memberId,
          amount: fromCents(-toCents(original.amount.toString())),
          paidOn: original.paidOn,
          method: original.method,
          note: input.note?.trim() || null,
          reversesPaymentId: original.id,
          createdBy: actorMemberId,
        },
      });
      return { payment: await this.loadPayment(tx, row.id), errors: [] };
    });
  }

  private async orgToday(tx: Tx, orgId: string): Promise<string> {
    const tz = await this.timezone(tx, orgId);
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
  }

  private async loadPayment(tx: Tx, id: string) {
    const r = await tx.commissionPayment.findUniqueOrThrow({
      where: { id },
      include: {
        member: { select: { displayName: true } },
        creator: { select: { displayName: true } },
      },
    });
    return {
      id: r.id,
      memberId: r.memberId,
      memberName: r.member.displayName,
      amount: fromCents(toCents(r.amount.toString())),
      paidOn: isoDate(r.paidOn),
      method: r.method,
      note: r.note,
      reversesPaymentId: r.reversesPaymentId,
      reversed: false,
      createdByName: r.creator?.displayName ?? null,
      createdAt: r.createdAt,
    };
  }
}
