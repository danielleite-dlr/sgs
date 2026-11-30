import { formatCurrencyDisplay } from '@/features/catalog/utils/currency-mask';
import { decimalToCents } from './money';
import { ORG_TIMEZONE_DEFAULT } from './period';

// Fase 12.1: desconto no agendamento levado à comanda (D-01/D-05).
export type DiscountType = 'percent' | 'amount';
export const DISCOUNT_REASON_MIN = 3;
export const DISCOUNT_REASON_MAX = 200;
export const DISCOUNT_ACTION_LABEL: Record<string, string> = {
  granted: 'Concedido',
  changed: 'Alterado',
  removed: 'Removido',
};

/** Estimativa em centavos (o servidor é a fonte da verdade). percent: half-up em inteiros. */
export function estimateDiscountCents(
  baseCents: number,
  type: DiscountType,
  decimal: string,
): number {
  if (!decimal) return 0;
  const v = decimalToCents(decimal);
  if (v <= 0 || baseCents <= 0) return 0;
  if (type === 'percent') return Math.min(baseCents, Math.floor((baseCents * v + 5000) / 10000));
  return Math.min(v, baseCents);
}

/** "10% (R$ 15,00)" / "12,5% (R$ 18,75)" / "R$ 20,00". */
export function describeDiscount(d: { type: string; value: string; amount: string }): string {
  const amount = `R$ ${formatCurrencyDisplay(d.amount)}`;
  if (d.type !== 'percent') return amount;
  const pct = Number(d.value).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return `${pct}% (${amount})`;
}

/**
 * dd/mm/aaaa HH:mm no fuso do salão (D-05). O front não recebe o fuso da org; o resto do app
 * usa ORG_TIMEZONE_DEFAULT.
 */
export function formatOrgDateTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: ORG_TIMEZONE_DEFAULT,
  })
    .format(new Date(iso))
    .replace(',', '');
}
