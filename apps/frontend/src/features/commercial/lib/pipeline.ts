import type { CommercialDeal, CommercialInteraction, CommercialStage } from '../api/deals.api';
import { toCents } from './commercial-labels';

/** Período usado nas métricas e no filtro do Pipeline. */
export type PipelinePeriod = 'today' | 'week' | 'month' | 'custom';
/** Filtro por desfecho: ganhos ou perdidos. */
export type PipelineStatusFilter = 'won' | 'lost' | '';

export interface PipelineFilterState {
  search: string;
  period: PipelinePeriod | '';
  customFrom: string; // YYYY-MM-DD
  customTo: string; // YYYY-MM-DD
  status: PipelineStatusFilter;
}

export const EMPTY_FILTERS: PipelineFilterState = {
  search: '',
  period: '',
  customFrom: '',
  customTo: '',
  status: '',
};

export const PERIOD_OPTIONS: { code: PipelinePeriod; label: string }[] = [
  { code: 'today', label: 'Hoje' },
  { code: 'week', label: 'Esta semana' },
  { code: 'month', label: 'Este mês' },
  { code: 'custom', label: 'Personalizado' },
];

export const STATUS_OPTIONS: { code: Exclude<PipelineStatusFilter, ''>; label: string }[] = [
  { code: 'won', label: 'Contratos fechados' },
  { code: 'lost', label: 'Perdidos' },
];

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

/** Intervalo [from, to] do período, no fuso do navegador. Semana começa na segunda. */
export function periodRange(
  period: PipelinePeriod,
  customFrom = '',
  customTo = '',
  now = new Date(),
): { from: Date; to: Date } {
  if (period === 'today') return { from: startOfDay(now), to: now };
  if (period === 'week') {
    const diff = now.getDay() === 0 ? -6 : 1 - now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() + diff);
    return { from: startOfDay(monday), to: now };
  }
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  if (period === 'month') return { from: monthStart, to: now };
  return {
    from: customFrom ? new Date(`${customFrom}T00:00:00`) : monthStart,
    to: customTo ? new Date(`${customTo}T23:59:59`) : now,
  };
}

function inRange(iso: string | null | undefined, r: { from: Date; to: Date }): boolean {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return t >= r.from.getTime() && t <= r.to.getTime();
}

/** Data de referência do período: fechamento para ganhos/perdidos, criação para abertos. */
function referenceDate(deal: CommercialDeal): string {
  return deal.status === 'open' ? deal.createdAt : (deal.closedAt ?? deal.stageEnteredAt);
}

const onlyDigits = (s: string) => s.replace(/\D/g, '');

export function filterDeals(
  deals: CommercialDeal[],
  f: PipelineFilterState,
  now = new Date(),
): CommercialDeal[] {
  let out = deals;
  if (f.status) out = out.filter((d) => d.status === f.status);
  if (f.period) {
    const r = periodRange(f.period, f.customFrom, f.customTo, now);
    out = out.filter((d) => inRange(referenceDate(d), r));
  }
  const q = f.search.trim().toLowerCase();
  if (q) {
    const qDigits = onlyDigits(q);
    out = out.filter(
      (d) =>
        d.lead.fullName.toLowerCase().includes(q) ||
        (d.packageName ?? '').toLowerCase().includes(q) ||
        (d.beneficiaryName ?? '').toLowerCase().includes(q) ||
        (qDigits.length >= 3 && onlyDigits(d.lead.phone ?? '').includes(qDigits)),
    );
  }
  return out;
}

export function hasActiveFilters(f: PipelineFilterState): boolean {
  return f.search.trim() !== '' || f.period !== '' || f.status !== '';
}

export function sumCents(deals: CommercialDeal[]): number {
  return deals.reduce((acc, d) => acc + (toCents(d.finalAmount ?? '') ?? 0), 0);
}

export interface PipelineMetricValues {
  started: number;
  won: number;
  wonCents: number;
  inProgress: number;
}

/**
 * Métricas do período (mesma definição do Atimos):
 * - conversas iniciadas: negócios criados no período;
 * - contratos fechados: ganhos com fechamento no período (+ soma);
 * - em andamento: negócios abertos criados no período.
 */
export function pipelineMetrics(
  deals: CommercialDeal[],
  period: PipelinePeriod,
  customFrom = '',
  customTo = '',
  now = new Date(),
): PipelineMetricValues {
  const r = periodRange(period, customFrom, customTo, now);
  const started = deals.filter((d) => inRange(d.createdAt, r));
  const won = deals.filter((d) => d.status === 'won' && inRange(d.closedAt, r));
  return {
    started: started.length,
    won: won.length,
    wonCents: sumCents(won),
    inProgress: started.filter((d) => d.status === 'open').length,
  };
}

/** Início do tempo de inatividade: última interação ou entrada na etapa. */
export function idleSince(deal: Pick<CommercialDeal, 'lastInteractionAt' | 'stageEnteredAt'>): string {
  return deal.lastInteractionAt ?? deal.stageEnteredAt;
}

/** "12 min", "3 h", "1 dia", "19 dias". */
export function formatIdle(sinceIso: string, now = new Date()): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(sinceIso).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} h`;
  const days = Math.round(minutes / (60 * 24));
  return `${days} dia${days > 1 ? 's' : ''}`;
}

/** Etapas abertas por posição. */
export function sortStages(stages: CommercialStage[]): CommercialStage[] {
  return [...stages].sort((a, b) => a.position - b.position);
}

/** Até duas iniciais do nome. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
}

export type ReminderState = 'overdue' | 'upcoming' | 'done';

export function reminderState(
  r: { completedAt: string | null; dueAt: string },
  now = new Date(),
): ReminderState {
  if (r.completedAt) return 'done';
  return new Date(r.dueAt).getTime() < now.getTime() ? 'overdue' : 'upcoming';
}

/** "atrasado 2 dias" / "hoje" / "amanhã" / "em 3 dias" (por dia de calendário). */
export function reminderBadge(dueIso: string, now = new Date()): string {
  const days = Math.round(
    (startOfDay(new Date(dueIso)).getTime() - startOfDay(now).getTime()) / 86_400_000,
  );
  if (days < 0) return `atrasado ${-days} dia${days < -1 ? 's' : ''}`;
  if (days === 0) return new Date(dueIso) < now ? 'atrasado hoje' : 'hoje';
  if (days === 1) return 'amanhã';
  return `em ${days} dias`;
}

/** ISO -> valor de <input type="datetime-local"> em hora LOCAL (corrige o UTC do Atimos). */
export function isoToLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Valor de datetime-local (hora local) -> ISO UTC. */
export function localInputToIso(local: string): string | null {
  if (!local) return null;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * Desconto digitado em % ou R$ -> centavos. `null` = inválido.
 * % aceita até 2 casas e no máximo 100; R$ não pode passar do preço.
 */
export function discountToCents(
  mode: 'pct' | 'brl',
  raw: string,
  priceCents: number | null,
): number | null {
  const v = raw.trim();
  if (v === '') return 0;
  if (mode === 'brl') {
    const c = toCents(v);
    if (c == null || c < 0) return null;
    if (priceCents != null && c > priceCents) return null;
    return c;
  }
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(v)) return null;
  const pct = Number(v.replace(',', '.'));
  if (pct > 100) return null;
  if (priceCents == null) return null;
  return Math.round((priceCents * pct) / 100);
}

/** Interações do negócio + as do lead sem negócio, da mais recente para a mais antiga. */
export function recordEntries(interactions: CommercialInteraction[], dealId: string) {
  return interactions
    .filter((i) => i.dealId === dealId || i.dealId == null)
    .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());
}
