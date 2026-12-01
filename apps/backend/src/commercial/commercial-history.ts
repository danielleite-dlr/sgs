import type { Prisma } from '@prisma/client';
import type { TenantPrismaClient } from '../database/types';
import { DEAL_KINDS, LOST_REASONS, COMMERCIAL_SOURCES } from './commercial-constants';

/**
 * Histórico automático do negócio (modelo Atimos): cada mudança vira uma interação do tipo
 * 'system' na mesma transação. Não é contato — não mexe em last_interaction_at nem entra nas
 * contagens de interações.
 */
export const SYSTEM_INTERACTION = 'system';

type Money = Prisma.Decimal | string | number | null | undefined;

function label(list: readonly { code: string; label: string }[], code: string | null | undefined) {
  if (!code) return '—';
  return list.find((i) => i.code === code)?.label ?? code;
}

export const kindLabel = (code: string | null | undefined) => label(DEAL_KINDS, code);
export const lostReasonLabel = (code: string | null | undefined) => label(LOST_REASONS, code);
export const sourceLabel = (code: string | null | undefined) => label(COMMERCIAL_SOURCES, code);

/** Date (coluna DATE, meia-noite UTC) -> 'dd/mm/aaaa'. */
export function formatDay(d: Date | null | undefined): string {
  if (!d) return 'sem data';
  const iso = d.toISOString().slice(0, 10);
  const [y, m, day] = iso.split('-');
  return `${day}/${m}/${y}`;
}

/** 1234.5 -> 'R$ 1.234,50'. */
export function formatBrl(v: Money): string {
  if (v === null || v === undefined || v === '') return '—';
  const n = Number(v.toString());
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ');
}

/** Instante -> 'dd/mm/aaaa HH:MM' no fuso informado. */
export function formatDateTimeTz(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(d)
    .replace(',', '');
}

/** Campos do negócio comparados no "Dados atualizados". */
export interface DealSnapshot {
  kind: string;
  beneficiaryName: string | null;
  eventDate: Date | null;
  packageName: string | null;
  discountAmount: Money;
  finalAmount: Money;
  source: string;
  location: string | null;
  notes: string | null;
}

const sameMoney = (a: Money, b: Money) =>
  (a === null || a === undefined ? null : Number(a.toString())) ===
  (b === null || b === undefined ? null : Number(b.toString()));

const text = (v: string | null | undefined) => (v && v.trim() ? v.trim() : '—');

/**
 * Texto "Dados atualizados: …" com o antes → depois de cada campo alterado,
 * ou null se nada mudou.
 */
export function describeDealUpdate(before: DealSnapshot, after: DealSnapshot): string | null {
  const parts: string[] = [];
  if (before.kind !== after.kind) {
    parts.push(`tipo ${kindLabel(before.kind)} → ${kindLabel(after.kind)}`);
  }
  if ((before.beneficiaryName ?? '') !== (after.beneficiaryName ?? '')) {
    parts.push(`nome da debutante ${text(before.beneficiaryName)} → ${text(after.beneficiaryName)}`);
  }
  if (formatDay(before.eventDate) !== formatDay(after.eventDate)) {
    parts.push(`data do evento ${formatDay(before.eventDate)} → ${formatDay(after.eventDate)}`);
  }
  if ((before.packageName ?? '') !== (after.packageName ?? '')) {
    parts.push(`pacote ${text(before.packageName)} → ${text(after.packageName)}`);
  }
  if (!sameMoney(before.discountAmount, after.discountAmount)) {
    parts.push(`desconto ${formatBrl(before.discountAmount)} → ${formatBrl(after.discountAmount)}`);
  }
  if (!sameMoney(before.finalAmount, after.finalAmount)) {
    parts.push(`valor ${formatBrl(before.finalAmount)} → ${formatBrl(after.finalAmount)}`);
  }
  if (before.source !== after.source) {
    parts.push(`origem ${sourceLabel(before.source)} → ${sourceLabel(after.source)}`);
  }
  if ((before.location ?? '') !== (after.location ?? '')) {
    parts.push(`local ${text(before.location)} → ${text(after.location)}`);
  }
  if ((before.notes ?? '') !== (after.notes ?? '')) parts.push('observações alteradas');
  return parts.length ? `Dados atualizados: ${parts.join('; ')}.` : null;
}

export interface DealEventInput {
  orgId: string;
  leadId: string;
  dealId: string | null;
  memberId: string | null;
  notes: string;
  at?: Date;
}

/** Grava uma entrada de histórico (dentro da transação do chamador). */
export async function logDealEvent(tx: TenantPrismaClient, e: DealEventInput): Promise<void> {
  await tx.commercialInteraction.create({
    data: {
      organizationId: e.orgId,
      leadId: e.leadId,
      dealId: e.dealId,
      type: SYSTEM_INTERACTION,
      notes: e.notes.slice(0, 2000),
      occurredAt: e.at ?? new Date(),
      createdBy: e.memberId,
    },
  });
}

/** Filtro Prisma que exclui as entradas de histórico (para contagens de contato). */
export const NOT_SYSTEM = { type: { not: SYSTEM_INTERACTION } } as const;
