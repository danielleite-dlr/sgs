// Fase 12.1 (D-01): rateio proporcional do desconto da comanda; funções puras.
import { Prisma } from '@prisma/client';
import { fromCents, parseMoneyInput, splitProportional, toCents } from '../common/money';

export type DiscountType = 'percent' | 'amount';

/** Definição normalizada do desconto (value sempre com 2 casas, ex.: "10.00"). */
export interface DiscountDef {
  type: DiscountType;
  value: string;
}

/** Item da comanda para o rateio; grossCents = unit_price * quantity. */
export interface DiscountItem {
  id: string;
  grossCents: number;
  eligible: boolean;
}

export const DISCOUNT_REASON_MIN = 3;
export const DISCOUNT_REASON_MAX = 200;

/**
 * Só serviços vindos do agendamento (ou unidade extra de pacote) e não cobertos
 * por contrato recebem desconto. Produtos e serviços avulsos da comanda ficam de fora.
 */
export function isDiscountEligible(i: {
  kind: string;
  contractId: string | null;
  appointmentId: string | null;
  packageId: string | null;
}): boolean {
  return (
    i.kind === 'service' &&
    i.contractId === null &&
    (i.appointmentId !== null || i.packageId !== null)
  );
}

/** Valor do desconto em centavos sobre a base; % com half-up, sempre em [0, base]. */
export function resolveDiscountCents(baseCents: number, def: DiscountDef): number {
  if (baseCents <= 0) return 0;
  const raw =
    def.type === 'percent'
      ? new Prisma.Decimal(baseCents)
          .mul(def.value)
          .div(100)
          .toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP)
          .toNumber()
      : toCents(def.value);
  return Math.max(0, Math.min(raw, baseCents));
}

/**
 * Reparte o desconto entre os itens elegíveis proporcionalmente ao bruto. Floor em
 * cada parte com o resto no último; nenhuma parcela passa do bruto (a sobra do clamp
 * vai do primeiro ao último item com folga). Σ parcelas = totalCents sempre.
 */
export function computeDiscountShares(
  items: DiscountItem[],
  def: DiscountDef | null,
): { shares: Map<string, number>; totalCents: number } {
  const shares = new Map<string, number>();
  for (const i of items) shares.set(i.id, 0);

  const eligible = items.filter((i) => i.eligible && i.grossCents > 0);
  const base = eligible.reduce((a, i) => a + i.grossCents, 0);
  if (!def || base === 0) return { shares, totalCents: 0 };

  const wanted = resolveDiscountCents(base, def);
  const parts = splitProportional(
    eligible.map((i) => i.grossCents),
    wanted,
  ).map((p, idx) => Math.max(0, Math.min(p, eligible[idx].grossCents)));

  let leftover = wanted - parts.reduce((a, b) => a + b, 0);
  for (let idx = 0; idx < eligible.length && leftover > 0; idx++) {
    const add = Math.min(eligible[idx].grossCents - parts[idx], leftover);
    parts[idx] += add;
    leftover -= add;
  }

  eligible.forEach((i, idx) => shares.set(i.id, parts[idx]));
  return { shares, totalCents: wanted };
}

export type DiscountValidation =
  | { ok: true; def: DiscountDef | null; reason: string }
  | { ok: false; code: string; message: string; field: string };

/**
 * Valida a entrada da API. Ordem: tipo → formato do valor → zero (sem desconto,
 * motivo não exigido) → motivo → faixa do % → base 0 → R$ acima da base.
 */
export function validateDiscountInput(
  input: { type: string; value: string; reason: string },
  eligibleBaseCents: number,
): DiscountValidation {
  const { type } = input;
  if (type !== 'percent' && type !== 'amount') {
    return {
      ok: false,
      code: 'DISCOUNT_INVALID_TYPE',
      message: 'Tipo de desconto inválido.',
      field: 'discount.type',
    };
  }

  const cents = typeof input.value === 'string' ? parseMoneyInput(input.value.trim()) : null;
  if (cents === null) {
    return {
      ok: false,
      code: 'DISCOUNT_INVALID_VALUE',
      message: 'Valor de desconto inválido.',
      field: 'discount.value',
    };
  }

  const reason = (input.reason ?? '').trim();
  if (cents === 0) return { ok: true, def: null, reason };

  if (reason.length < DISCOUNT_REASON_MIN) {
    return {
      ok: false,
      code: 'DISCOUNT_REASON_REQUIRED',
      message: 'Informe o motivo do desconto (mínimo 3 caracteres).',
      field: 'discount.reason',
    };
  }
  if (reason.length > DISCOUNT_REASON_MAX) {
    return {
      ok: false,
      code: 'DISCOUNT_REASON_TOO_LONG',
      message: 'O motivo do desconto pode ter no máximo 200 caracteres.',
      field: 'discount.reason',
    };
  }

  if (type === 'percent' && cents > 10000) {
    return {
      ok: false,
      code: 'DISCOUNT_INVALID_PERCENT',
      message: 'O desconto em % deve ser maior que 0 e no máximo 100.',
      field: 'discount.value',
    };
  }

  if (eligibleBaseCents <= 0) {
    return {
      ok: false,
      code: 'DISCOUNT_NO_ELIGIBLE',
      message: 'Não há serviços do agendamento para aplicar o desconto.',
      field: 'discount.value',
    };
  }

  if (type === 'amount' && cents > eligibleBaseCents) {
    return {
      ok: false,
      code: 'DISCOUNT_EXCEEDS_TOTAL',
      message: `O desconto não pode ser maior que o total dos serviços (R$ ${fromCents(eligibleBaseCents).replace('.', ',')}).`,
      field: 'discount.value',
    };
  }

  return { ok: true, def: { type, value: fromCents(cents) }, reason };
}
