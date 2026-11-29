// Fase 12.1: desconto da comanda — escrita (estado atual + evento append-only) e permissão (D-03/D-04).
import type { Prisma } from '@prisma/client';
import { checkAccess, type ResolvedAccess } from '../authz/access/access-resolve';
import { PERMISSIONS } from '../authz/permissions.catalog';
import { fromCents, toCents } from '../common/money';
import type { TenantPrismaClient } from '../database/types';
import { validateDiscountInput, type DiscountDef } from './comanda-discount';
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
