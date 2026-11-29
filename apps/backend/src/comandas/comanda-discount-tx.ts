// Fase 12.1: desconto da comanda — escrita (estado atual + evento append-only) e permissão (D-03/D-04).
import type { Prisma } from '@prisma/client';
import { checkAccess, type ResolvedAccess } from '../authz/access/access-resolve';
import { PERMISSIONS } from '../authz/permissions.catalog';
import { fromCents, toCents } from '../common/money';
import type { TenantPrismaClient } from '../database/types';
import {
  DISCOUNT_REASON_MAX,
  DISCOUNT_REASON_MIN,
  validateDiscountInput,
  type DiscountDef,
} from './comanda-discount';
import { ComandaError, recalcComandaTotal } from './comanda-items';

export const DISCOUNT_FORBIDDEN_MESSAGE = 'Você não tem permissão para conceder desconto.';

export const DISCOUNT_ALREADY_APPLIED_MESSAGE =
  'Esta comanda já tem desconto. Altere o desconto na própria comanda.';

/** D-03: item "Conceder desconto" ligado e permissão comanda.discount. */
export function canGrantDiscount(access: ResolvedAccess | null): boolean {
  return (
    !!access &&
    checkAccess(access, ['conceder-desconto'], [PERMISSIONS.COMANDA_DISCOUNT]).ok
  );
}

export function assertCanGrantDiscount(access: ResolvedAccess | null): void {
  if (!canGrantDiscount(access)) {
    throw new ComandaError('DISCOUNT_FORBIDDEN', DISCOUNT_FORBIDDEN_MESSAGE, 'discount');
  }
}

/** Base elegível (centavos): serviços do agendamento/pacote fora de contrato (PA-2). */
export async function eligibleBaseCentsTx(
  tx: TenantPrismaClient,
  comandaId: string,
): Promise<number> {
  const rows = await tx.$queryRaw<{ base: Prisma.Decimal | null }[]>`
    SELECT COALESCE(SUM(unit_price * quantity), 0) AS base
      FROM comanda_items
     WHERE comanda_id = ${comandaId}::uuid
       AND kind = 'service'
       AND contract_id IS NULL
       AND (appointment_id IS NOT NULL OR package_id IS NOT NULL)`;
  return toCents(rows[0]?.base ?? 0);
}

/** Desconto efetivamente aplicado hoje (Σ discount_amount dos itens), em centavos. */
export async function currentDiscountCentsTx(
  tx: TenantPrismaClient,
  comandaId: string,
): Promise<number> {
  const rows = await tx.$queryRaw<{ amount: Prisma.Decimal | null }[]>`
    SELECT COALESCE(SUM(discount_amount), 0) AS amount
      FROM comanda_items
     WHERE comanda_id = ${comandaId}::uuid`;
  return toCents(rows[0]?.amount ?? 0);
}

/** Grava o estado do desconto na comanda, reaplica pelo funil e registra o evento. */
export async function writeComandaDiscountTx(
  tx: TenantPrismaClient,
  args: {
    orgId: string;
    comandaId: string;
    def: DiscountDef | null;
    reason: string;
    actorMemberId: string;
    action: 'granted' | 'changed' | 'removed';
  },
): Promise<void> {
  const { orgId, comandaId, def, reason, actorMemberId, action } = args;
  await tx.comanda.update({
    where: { id: comandaId },
    data: def
      ? {
          discountType: def.type,
          discountValue: def.value,
          discountReason: reason,
          discountBy: actorMemberId,
          discountAt: new Date(),
        }
      : {
          discountType: null,
          discountValue: null,
          discountReason: null,
          discountBy: null,
          discountAt: null,
        },
  });
  await recalcComandaTotal(tx, comandaId);
  const amount = await currentDiscountCentsTx(tx, comandaId);
  await tx.comandaDiscountEvent.create({
    data: {
      organizationId: orgId,
      comandaId,
      action,
      discountType: def?.type ?? null,
      discountValue: def?.value ?? null,
      amount: fromCents(amount),
      reason,
      actorMemberId,
    },
  });
}

/** Desconto informado no cadastro do agendamento (D-01); permissão já checada fora (D-03). */
export async function grantVisitDiscountTx(
  tx: TenantPrismaClient,
  args: {
    orgId: string;
    comandaId: string;
    memberId: string;
    input: { type: string; value: string; reason: string };
  },
): Promise<void> {
  const c = await tx.comanda.findUnique({
    where: { id: args.comandaId },
    select: { discountType: true },
  });
  if (c?.discountType) {
    throw new ComandaError(
      'DISCOUNT_ALREADY_APPLIED',
      DISCOUNT_ALREADY_APPLIED_MESSAGE,
      'discount',
    );
  }
  const v = validateDiscountInput(
    args.input,
    await eligibleBaseCentsTx(tx, args.comandaId),
  );
  if (!v.ok) throw new ComandaError(v.code, v.message, v.field);
  if (v.def === null) return;
  await writeComandaDiscountTx(tx, {
    orgId: args.orgId,
    comandaId: args.comandaId,
    def: v.def,
    reason: v.reason,
    actorMemberId: args.memberId,
    action: 'granted',
  });
}

async function currentDiscountTypeTx(
  tx: TenantPrismaClient,
  comandaId: string,
): Promise<string | null> {
  const c = await tx.comanda.findUnique({
    where: { id: comandaId },
    select: { discountType: true },
  });
  return c?.discountType ?? null;
}

/**
 * Armadilha 4: depois do recálculo, pagamentos em não-dinheiro não podem passar
 * do total (mesma regra do NON_CASH_EXCEEDS_TOTAL de addPayment; só dinheiro gera
 * troco). O throw desfaz a transação inteira.
 */
async function assertPaymentsFitTx(tx: TenantPrismaClient, comandaId: string): Promise<void> {
  const rows = await tx.$queryRaw<{ total: Prisma.Decimal; non_cash: Prisma.Decimal | null }[]>`
    SELECT c.total,
           COALESCE((SELECT SUM(p.amount) FROM comanda_payments p
                      WHERE p.comanda_id = c.id AND p.method <> 'cash'), 0) AS non_cash
      FROM comandas c
     WHERE c.id = ${comandaId}::uuid`;
  const row = rows[0];
  if (row && toCents(row.non_cash ?? 0) > toCents(row.total)) {
    throw new ComandaError(
      'DISCOUNT_BELOW_PAID',
      'Remova ou reduza os pagamentos antes de aumentar o desconto.',
      'discount.value',
    );
  }
}

/** D-04: cria (granted) ou altera (changed) o desconto da comanda aberta; permissão checada fora. */
export async function setComandaDiscountTx(
  tx: TenantPrismaClient,
  args: {
    orgId: string;
    comandaId: string;
    memberId: string;
    input: { type: string; value: string; reason: string };
  },
): Promise<void> {
  const current = await currentDiscountTypeTx(tx, args.comandaId);
  const v = validateDiscountInput(args.input, await eligibleBaseCentsTx(tx, args.comandaId));
  if (!v.ok) throw new ComandaError(v.code, v.message, v.field);
  if (v.def === null) {
    throw new ComandaError(
      'DISCOUNT_ZERO',
      'Informe um valor maior que zero ou use Remover desconto.',
      'discount.value',
    );
  }
  await writeComandaDiscountTx(tx, {
    orgId: args.orgId,
    comandaId: args.comandaId,
    def: v.def,
    reason: v.reason,
    actorMemberId: args.memberId,
    action: current ? 'changed' : 'granted',
  });
  await assertPaymentsFitTx(tx, args.comandaId);
}

/** D-04: remove o desconto da comanda aberta com motivo (evento removed). */
export async function removeComandaDiscountTx(
  tx: TenantPrismaClient,
  args: { orgId: string; comandaId: string; memberId: string; reason: string },
): Promise<void> {
  if (!(await currentDiscountTypeTx(tx, args.comandaId))) {
    throw new ComandaError('DISCOUNT_NOT_FOUND', 'A comanda não tem desconto.', 'comandaId');
  }
  const reason = (args.reason ?? '').trim();
  if (reason.length < DISCOUNT_REASON_MIN) {
    throw new ComandaError(
      'DISCOUNT_REASON_REQUIRED',
      'Informe o motivo do desconto (mínimo 3 caracteres).',
      'discount.reason',
    );
  }
  if (reason.length > DISCOUNT_REASON_MAX) {
    throw new ComandaError(
      'DISCOUNT_REASON_TOO_LONG',
      'O motivo do desconto pode ter no máximo 200 caracteres.',
      'discount.reason',
    );
  }
  await writeComandaDiscountTx(tx, {
    orgId: args.orgId,
    comandaId: args.comandaId,
    def: null,
    reason,
    actorMemberId: args.memberId,
    action: 'removed',
  });
}
