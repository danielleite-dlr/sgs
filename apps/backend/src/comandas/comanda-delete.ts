import type { Prisma } from '@prisma/client';
import { recordAudit } from '../common/audit-log';
import { fromCents, toCents } from '../common/money';
import type { TenantPrismaClient } from '../database/types';
import { BLOCKING_STATUSES } from '../appointments/appointment-status';
import { ComandaError } from './comanda-items';

export const MIN_DELETE_REASON = 3;

type LockedComanda = {
  id: string;
  code: string;
  status: string;
  total: Prisma.Decimal;
};

/**
 * Quick 261217-exc — excluir comanda é CANCELAR (soft delete): status 'cancelled',
 * cancelled_at e cancel_reason. Nada é apagado: itens, desconto e histórico continuam
 * no banco e a lista já filtra por "Canceladas". Apagar de verdade furaria a numeração
 * (comanda_sequences) e deixaria caixa/crédito apontando para nada.
 *
 * Só comanda ABERTA, SEM pagamento e SEM agendamento ativo:
 *  - fechada: o fechamento já gravou faturamento, comissão, estoque e caixa — reabra antes;
 *  - com pagamento: tire o pagamento primeiro (mesma regra do cancelamento de agendamento);
 *  - com agendamento ativo: cancele na agenda, senão sobra agendamento apontando para
 *    comanda excluída e sem como fechar.
 *
 * O sinal NÃO é tocado: já é crédito da cliente (D-03/D-15, igual a releaseComandaTx).
 */
export async function deleteComandaTx(
  tx: TenantPrismaClient,
  orgId: string,
  memberId: string,
  comandaId: string,
  reason: string,
  now = new Date(),
): Promise<void> {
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
    throw new ComandaError(
      'COMANDA_CLOSED',
      'Reabra a comanda antes de excluir.',
      'id',
    );
  }

  const payments = await tx.comandaPayment.count({ where: { comandaId } });
  if (payments > 0) {
    throw new ComandaError(
      'COMANDA_HAS_PAYMENTS',
      'Remova os pagamentos da comanda antes de excluir.',
      'id',
    );
  }

  const appointments = await tx.appointment.count({
    where: { comandaId, status: { in: [...BLOCKING_STATUSES] } },
  });
  if (appointments > 0) {
    throw new ComandaError(
      'COMANDA_HAS_APPOINTMENTS',
      'Esta comanda veio da agenda — cancele o agendamento na agenda.',
      'id',
    );
  }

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
    metadata: { code: comanda.code, total: fromCents(toCents(comanda.total)) },
  });
}
