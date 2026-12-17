import { ComandaError } from './comanda-items';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Data local (YYYY-MM-DD) de um instante no fuso da org. */
export function localDate(instant: Date, tz: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

/** Diferença (ms) entre o relógio local do fuso e o UTC naquele instante. */
export function tzOffsetMs(instant: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second'));
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

export interface DayInstant {
  at: Date;
  backdated: boolean;
}

interface DayErrors {
  code: string;
  field: string;
  invalid: string;
  future: string;
}

const CLOSE_ERRORS: DayErrors = {
  code: 'INVALID_CLOSE_DATE',
  field: 'closedOn',
  invalid: 'Data do atendimento inválida.',
  future: 'A data do atendimento não pode ser futura.',
};

const PAYMENT_ERRORS: DayErrors = {
  code: 'INVALID_PAYMENT_DATE',
  field: 'paidOn',
  invalid: 'Data do pagamento inválida.',
  future: 'A data do pagamento não pode ser futura.',
};

/** Dia local (YYYY-MM-DD) -> instante. Hoje é agora; dia passado vira 12:00 locais. */
function resolveDayInstant(day: string, tz: string, now: Date, e: DayErrors): DayInstant {
  const [y, m, d] = day.split('-').map(Number);
  const valid =
    DATE_RE.test(day) && new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === day;
  if (!valid) throw new ComandaError(e.code, e.invalid, e.field);
  const today = localDate(now, tz);
  if (day > today) throw new ComandaError(e.code, e.future, e.field);
  if (day === today) return { at: now, backdated: false };
  const noonUtc = new Date(Date.UTC(y, m - 1, d, 12));
  return { at: new Date(noonUtc.getTime() - tzOffsetMs(noonUtc, tz)), backdated: true };
}

/**
 * Instante do atendimento (261124-k9b). Sem data, ou com a data de hoje, é agora.
 * Data passada vira 12:00 locais daquele dia: faturamento (closed_at) e comissão
 * entram no dia do atendimento, não no dia em que alguém lançou. Futura é recusada.
 */
export function resolveCloseInstant(
  closedOn: string | null | undefined,
  tz: string,
  now: Date = new Date(),
): DayInstant {
  if (!closedOn) return { at: now, backdated: false };
  return resolveDayInstant(closedOn, tz, now, CLOSE_ERRORS);
}

/**
 * Instante de UMA linha de pagamento (quick 261209-pgt): é o dia em que aquele
 * dinheiro entrou, e é ele que o fechamento usa no caixa. Cada linha tem o seu —
 * crédito de um pacote pago em outro dia e o dinheiro de hoje não se misturam.
 * Sem data, agora. Futura é recusada.
 */
export function resolvePaymentInstant(
  paidOn: string | null | undefined,
  tz: string,
  now: Date = new Date(),
): DayInstant {
  if (!paidOn) return { at: now, backdated: false };
  return resolveDayInstant(paidOn, tz, now, PAYMENT_ERRORS);
}
