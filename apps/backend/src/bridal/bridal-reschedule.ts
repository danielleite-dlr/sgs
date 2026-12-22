import type { TenantPrismaClient } from '../database/types';
import { syncAssistantAfterUpdateTx } from './bridal-assistant';
import { BridalError } from './bridal-errors';

/**
 * Remarcação do evento em patch parcial (261222-edc).
 *
 * `updateBridalGroup` exige o formulário inteiro do grupo; aqui só a data e o horário
 * mudam, com a cascata que o dia novo obriga:
 *
 * - `readyBy` e `companionsReadyBy` precisam cair no dia do evento (bridal.service.ts
 *   valida isso). Em vez de zerar e perder o horário combinado, os dois andam o mesmo
 *   número de dias, mantendo a hora: "pronta às 14h" continua às 14h na data nova.
 * - a assistente é revista — pode perder a elegibilidade ou precisar que o bloqueio
 *   dela mude de dia.
 *
 * Não remarca os agendamentos do evento: isso é do "Refazer agenda com IA" (261218-rfz).
 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY_MS = 86_400_000;

function isValidDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export interface RescheduleGroupInput {
  /** Omitido = mantém. */
  eventDate?: string;
  /** Omitido = mantém; null ou vazio = limpa. */
  eventTime?: string | null;
}

export interface RescheduleGroupResult {
  /** Data do evento depois da remarcação (YYYY-MM-DD), mudando ela ou não. */
  eventDate: string;
  /** true quando o DIA mudou — só então o contrato precisa de novo prazo de saldo. */
  dateChanged: boolean;
  /** Aviso da assistente, quando houve. */
  warning: string | null;
}

export async function rescheduleGroupTx(
  tx: TenantPrismaClient,
  orgId: string,
  actorId: string,
  groupId: string,
  input: RescheduleGroupInput,
): Promise<RescheduleGroupResult> {
  const before = await tx.bridalGroup.findUniqueOrThrow({
    where: { id: groupId },
    select: {
      eventDate: true,
      eventTime: true,
      readyBy: true,
      companionsReadyBy: true,
    },
  });
  const beforeYmd = before.eventDate.toISOString().slice(0, 10);

  if (input.eventDate !== undefined && !isValidDate(input.eventDate)) {
    throw new BridalError('INVALID_EVENT_DATE', 'Data do evento inválida.', 'eventDate');
  }
  let eventTime: string | null | undefined;
  if (input.eventTime !== undefined) {
    eventTime = input.eventTime?.trim() || null;
    if (eventTime && !TIME_RE.test(eventTime)) {
      throw new BridalError('INVALID_EVENT_TIME', 'Horário do evento inválido.', 'eventTime');
    }
  }

  const afterYmd = input.eventDate ?? beforeYmd;
  const dateChanged = afterYmd !== beforeYmd;
  const timeChanged = eventTime !== undefined && eventTime !== before.eventTime;
  if (!dateChanged && !timeChanged) {
    return { eventDate: beforeYmd, dateChanged: false, warning: null };
  }

  const shiftDays = dateChanged
    ? Math.round(
        (Date.parse(`${afterYmd}T00:00:00.000Z`) - Date.parse(`${beforeYmd}T00:00:00.000Z`)) /
          DAY_MS,
      )
    : 0;
  const shift = (d: Date | null): Date | null =>
    d === null ? null : new Date(d.getTime() + shiftDays * DAY_MS);

  await tx.bridalGroup.update({
    where: { id: groupId },
    data: {
      ...(dateChanged
        ? {
            eventDate: new Date(`${afterYmd}T00:00:00.000Z`),
            // ambos têm de cair no dia do evento: andam junto, na mesma hora
            readyBy: shift(before.readyBy),
            companionsReadyBy: shift(before.companionsReadyBy),
          }
        : {}),
      ...(eventTime !== undefined ? { eventTime } : {}),
    },
  });

  const warning = await syncAssistantAfterUpdateTx(tx, orgId, actorId, groupId, beforeYmd);
  return { eventDate: afterYmd, dateChanged, warning };
}
