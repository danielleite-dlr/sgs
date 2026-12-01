import type { CommercialDeal, CommercialStage } from '../api/deals.api';
import type { CommercialReminder } from '../api/reminders.api';
import { sumCents, idleSince } from './pipeline';

/** Período do bloco "Resultado com filtro". */
export type ResultPeriod = 'last7' | 'last15' | 'month' | 'custom';

export const RESULT_PERIOD_OPTIONS: { code: ResultPeriod; label: string }[] = [
  { code: 'last7', label: 'Últimos 7 dias' },
  { code: 'last15', label: 'Últimos 15 dias' },
  { code: 'month', label: 'Este mês' },
  { code: 'custom', label: 'Personalizado' },
];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Intervalo por dias de calendário (corrige o "mesmo horário" e o UTC do Atimos). */
export function resultRange(
  period: ResultPeriod,
  from = '',
  to = '',
  now = new Date(),
): { from: Date; to: Date } {
  const today = startOfDay(now);
  if (period === 'last7' || period === 'last15') {
    const days = period === 'last7' ? 6 : 14;
    return { from: new Date(today.getFullYear(), today.getMonth(), today.getDate() - days), to: now };
  }
  if (period === 'month') return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: now };
  return {
    from: from ? new Date(`${from}T00:00:00`) : new Date(now.getFullYear(), now.getMonth(), 1),
    to: to ? new Date(`${to}T23:59:59`) : now,
  };
}

const within = (iso: string | null | undefined, r: { from: Date; to: Date }) => {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return t >= r.from.getTime() && t <= r.to.getTime();
};

export interface ResultCards {
  won: number;
  wonCents: number;
  lost: number;
  lostCents: number;
  /** Ganhos / (ganhos + perdidos) no período; null sem fechados. */
  conversion: number | null;
  active: number;
  activeCents: number;
}

/** Fechados no período (pela data de fechamento) e negócios ativos agora. */
export function resultCards(
  deals: CommercialDeal[],
  period: ResultPeriod,
  from = '',
  to = '',
  now = new Date(),
): ResultCards {
  const r = resultRange(period, from, to, now);
  const won = deals.filter((d) => d.status === 'won' && within(d.closedAt, r));
  const lost = deals.filter((d) => d.status === 'lost' && within(d.closedAt, r));
  const active = deals.filter((d) => d.status === 'open');
  const closed = won.length + lost.length;
  return {
    won: won.length,
    wonCents: sumCents(won),
    lost: lost.length,
    lostCents: sumCents(lost),
    conversion: closed ? won.length / closed : null,
    active: active.length,
    activeCents: sumCents(active),
  };
}

export interface SlaCards {
  withSla: number;
  overdue: number;
  /** Média de minutos sem interação entre os negócios com prazo; null sem negócios. */
  avgIdleMinutes: number | null;
}

/** Prazo do funil: negócios abertos em etapas com prazo configurado. */
export function slaCards(
  deals: CommercialDeal[],
  stages: CommercialStage[],
  now = new Date(),
): SlaCards {
  const withSlaStage = new Set(stages.filter((s) => s.kind === 'open' && s.slaDays != null).map((s) => s.id));
  const list = deals.filter((d) => d.status === 'open' && withSlaStage.has(d.stage.id));
  const idle = list.map((d) => (now.getTime() - new Date(idleSince(d)).getTime()) / 60000);
  return {
    withSla: list.length,
    overdue: list.filter((d) => d.overdue).length,
    avgIdleMinutes: idle.length ? idle.reduce((a, b) => a + b, 0) / idle.length : null,
  };
}

/** "3 dias", "5 h", "12 min", "—". */
export function formatMinutes(min: number | null): string {
  if (min == null) return '—';
  if (min >= 60 * 24) {
    const d = Math.round(min / (60 * 24));
    return `${d} dia${d > 1 ? 's' : ''}`;
  }
  if (min >= 60) return `${Math.round(min / 60)} h`;
  return `${Math.max(0, Math.round(min))} min`;
}

export type FollowUpStatus = 'overdue' | 'urgent' | 'ok';

/** Atrasado (venceu), Urgente (vence em menos de 24 h) ou No prazo. */
export function followUpStatus(dueIso: string, now = new Date()): FollowUpStatus {
  const diff = new Date(dueIso).getTime() - now.getTime();
  if (diff < 0) return 'overdue';
  return diff < 24 * 3_600_000 ? 'urgent' : 'ok';
}

/** Próximas ações: pendentes por vencimento, filtro opcional por responsável, no máximo `limit`. */
export function nextActions(
  reminders: CommercialReminder[],
  owner = '',
  limit = 10,
): CommercialReminder[] {
  return reminders
    .filter((r) => !r.completedAt && (!owner || r.createdBy?.displayName === owner))
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    .slice(0, limit);
}

/** Quantidade de negócios por etapa (todas as etapas, em ordem). */
export function stageCounts(
  deals: CommercialDeal[],
  stages: CommercialStage[],
): { stage: CommercialStage; count: number }[] {
  const ordered = [...stages].sort((a, b) => a.position - b.position);
  return ordered.map((s) => ({ stage: s, count: deals.filter((d) => d.stage.id === s.id).length }));
}
