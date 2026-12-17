import type { Prisma } from '@prisma/client';
import { recordAudit } from '../common/audit-log';
import { fromCents, toCents } from '../common/money';
import type { TenantPrismaClient } from '../database/types';
import { BLOCKING_STATUSES } from '../appointments/appointment-status';
import { cancelAppointmentTx } from '../appointments/appointment-cancel';
import { ComandaError } from './comanda-items';

export const MIN_DELETE_REASON = 3;

/** Atendimento que já começou (ou já foi fechado): não cai junto com a comanda. */
export const BUSY_APPOINTMENT_STATUSES = ['in_progress', 'completed'] as const;

type LockedComanda = {
  id: string;
  code: string;
  status: string;
  total: Prisma.Decimal;
};

type LinkedAppointment = { id: string; status: string };

/** Mensagem do bloqueio, conforme o que trava: em andamento ou já concluído. */
export function busyAppointmentMessage(statuses: readonly string[]): string {
  return statuses.includes('in_progress')
    ? 'Há atendimento em andamento nesta comanda — encerre ou cancele na agenda antes de excluir.'
    : 'Há atendimento concluído nesta comanda — trate na agenda antes de excluir.';
}

/**
 * Quick 261217-exc — excluir comanda é CANCELAR (soft delete): status 'cancelled',
 * cancelled_at e cancel_reason. Nada é apagado: itens, desconto e histórico continuam
 * no banco e a lista já filtra por "Canceladas". Apagar de verdade furaria a numeração
 * (comanda_sequences) e deixaria caixa/crédito apontando para nada.
 *
 * Agendamento ligado à comanda (261217-exc, 2ª rodada): se ainda NÃO começou
 * (scheduled/confirmed), a exclusão cancela o agendamento junto, pelo mesmo caminho da
 * agenda (cancelAppointmentTx → releaseComandaTx), com o mesmo motivo. Se já começou ou
 * foi concluído, bloqueia: encerrar atendimento é decisão da agenda, não do caixa.
 *
 * Só comanda ABERTA e SEM pagamento:
 *  - fechada: o fechamento já gravou faturamento, comissão, estoque e caixa — reabra antes;
 *  - com pagamento: tire o pagamento primeiro (mesma regra do cancelamento de agendamento).
 *
 * O sinal NÃO é tocado: já é crédito da cliente (D-03/D-15, igual a releaseComandaTx).
 *
 * Devolve os agendamentos cancelados junto, para o push sair depois do commit.
 */
export async function deleteComandaTx(
  tx: TenantPrismaClient,
  orgId: string,
  memberId: string,
  comandaId: string,
  reason: string,
  now = new Date(),
): Promise<{ cancelledAppointmentIds: string[] }> {
  const why = (reason ?? '').trim();
  if (why.length < MIN_DELETE_REASON) {
    throw new ComandaError('REASON_REQUIRED', 'Informe o motivo da exclusão.', 'reason');
  }

  const rows = await tx.$queryRaw<LockedComanda[]>`
    SELECT id, code, status, total
      FROM comandas WHERE id = ${comandaId}::uuid FOR UPDATE`;
  const comanda = rows[0];
  if (!comanda) throw new ComandaError('NOT_FOUND', 'Comanda não encontrada.', 'id');

  if (comanda.status === 'cancelled') {
    throw new ComandaError('COMANDA_ALREADY_CANCELLED', 'Esta comanda já foi excluída.', 'id');
  }
  if (comanda.status !== 'open') {
    throw new ComandaError('COMANDA_CLOSED', 'Reabra a comanda antes de excluir.', 'id');
  }

  const payments = await tx.comandaPayment.count({ where: { comandaId } });
  if (payments > 0) {
    throw new ComandaError(
      'COMANDA_HAS_PAYMENTS',
      'Remova os pagamentos da comanda antes de excluir.',
      'id',
    );
  }

  // Ordem estável: o último cancelamento é o que faz releaseComandaTx cancelar a comanda.
  const linked: LinkedAppointment[] = await tx.appointment.findMany({
    where: { comandaId, status: { in: [...BLOCKING_STATUSES] } },
    select: { id: true, status: true },
    orderBy: { startsAt: 'asc' },
  });
  const busy = linked.filter((a) =>
    (BUSY_APPOINTMENT_STATUSES as readonly string[]).includes(a.status),
  );
  if (busy.length > 0) {
    throw new ComandaError(
      'COMANDA_HAS_ACTIVE_APPOINTMENTS',
      busyAppointmentMessage(busy.map((a) => a.status)),
      'id',
    );
  }

  for (const appt of linked) {
    await cancelAppointmentTx(tx, { appointmentId: appt.id, memberId, reason: why });
    // Mesmo registro que o cancelamento pela agenda deixa, para o log contar a história.
    await recordAudit(tx, {
      orgId,
      actorMemberId: memberId,
      action: 'appointment.cancel',
      entityType: 'appointment',
      entityId: appt.id,
      reason: why,
      metadata: { reasonTag: null, viaComandaId: comandaId },
    });
  }

  // Idempotente: releaseComandaTx já pode ter cancelado a comanda ao soltar o último
  // agendamento; aqui o motivo e o instante ficam os mesmos de qualquer jeito.
  await tx.$executeRaw`
    UPDATE comandas
       SET status = 'cancelled', cancelled_at = ${now}, cancel_reason = ${why}, updated_at = now()
     WHERE id = ${comandaId}::uuid`;

  await recordAudit(tx, {
    orgId,
    actorMemberId: memberId,
    action: 'comanda.delete',
    entityType: 'comanda',
    entityId: comandaId,
    reason: why,
    metadata: {
      code: comanda.code,
      total: fromCents(toCents(comanda.total)),
      cancelledAppointmentIds: linked.map((a) => a.id),
    },
  });

  return { cancelledAppointmentIds: linked.map((a) => a.id) };
}
