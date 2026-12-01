import type { TenantPrismaClient } from '../database/types';

/**
 * Cadência automática de follow-up (modelo Atimos).
 *
 * Depois de um contato (ou de uma mudança de etapa) num negócio aberto, se o lead não tem
 * nenhum lembrete pendente, cria o próximo lembrete automático: 1, 2, 4, 7 e 14 dias depois,
 * às 09:30 no fuso da organização. A contagem recomeça quando o negócio muda de etapa e
 * para depois do 5º lembrete automático na mesma etapa.
 */
export const FOLLOW_UP_DAYS = [1, 2, 4, 7, 14] as const;
export const FOLLOW_UP_TITLE = 'Fazer follow-up com o cliente';
export const FOLLOW_UP_TIME = '09:30';
export const REMINDER_SOURCE_AUTO = 'auto';

/** Dias até o próximo follow-up, dado quantos automáticos já houve na etapa; null = parou. */
export function nextFollowUpOffset(autoCountInStage: number): number | null {
  return FOLLOW_UP_DAYS[autoCountInStage] ?? null;
}

export interface FollowUpDeal {
  id: string;
  leadId: string;
  status: string;
  stageEnteredAt: Date;
  assigneeMemberId: string | null;
}

async function orgTimezone(tx: TenantPrismaClient, orgId: string): Promise<string> {
  const org = await tx.organization.findUnique({
    where: { id: orgId },
    select: { timezone: true },
  });
  return org?.timezone ?? 'America/Sao_Paulo';
}

/** Instante de "hoje + N dias, 09:30" no fuso da organização. */
async function dueAtLocal(
  tx: TenantPrismaClient,
  tz: string,
  now: Date,
  days: number,
): Promise<Date> {
  const rows = await tx.$queryRaw<{ due: Date }[]>`
    SELECT ((date_trunc('day', ${now}::timestamptz AT TIME ZONE ${tz})
             + make_interval(days => ${days}::int) + ${FOLLOW_UP_TIME}::time)
            AT TIME ZONE ${tz}) AS due`;
  return rows[0].due;
}

/**
 * Agenda o próximo follow-up automático do negócio, se couber. Roda dentro da transação do
 * chamador. O lembrete fica com a responsável do negócio (ou com quem fez a ação, sem
 * responsável). Devolve o id criado ou null.
 */
export async function scheduleFollowUp(
  tx: TenantPrismaClient,
  orgId: string,
  deal: FollowUpDeal,
  actorMemberId: string | null,
  now = new Date(),
): Promise<string | null> {
  if (deal.status !== 'open') return null;
  const pending = await tx.commercialReminder.count({
    where: { leadId: deal.leadId, completedAt: null },
  });
  if (pending > 0) return null;
  const autoInStage = await tx.commercialReminder.count({
    where: {
      dealId: deal.id,
      source: REMINDER_SOURCE_AUTO,
      createdAt: { gte: deal.stageEnteredAt },
    },
  });
  const offset = nextFollowUpOffset(autoInStage);
  if (offset === null) return null;
  const tz = await orgTimezone(tx, orgId);
  const row = await tx.commercialReminder.create({
    data: {
      organizationId: orgId,
      leadId: deal.leadId,
      dealId: deal.id,
      title: FOLLOW_UP_TITLE,
      dueAt: await dueAtLocal(tx, tz, now, offset),
      source: REMINDER_SOURCE_AUTO,
      createdBy: deal.assigneeMemberId ?? actorMemberId,
    },
    select: { id: true },
  });
  return row.id;
}

/** Ao fechar o negócio (ganho/perdido), conclui os follow-ups automáticos pendentes dele. */
export async function closeAutoFollowUps(
  tx: TenantPrismaClient,
  dealId: string,
  now = new Date(),
): Promise<number> {
  const r = await tx.commercialReminder.updateMany({
    where: { dealId, source: REMINDER_SOURCE_AUTO, completedAt: null },
    data: { completedAt: now },
  });
  return r.count;
}

/** Ao trocar o responsável, passa para ela os follow-ups automáticos pendentes do negócio. */
export async function transferAutoFollowUps(
  tx: TenantPrismaClient,
  dealId: string,
  memberId: string | null,
): Promise<void> {
  if (!memberId) return;
  await tx.commercialReminder.updateMany({
    where: { dealId, source: REMINDER_SOURCE_AUTO, completedAt: null },
    data: { createdBy: memberId },
  });
}
