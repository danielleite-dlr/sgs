import type { TenantPrismaClient } from "../database/types";
import { BLOCKING_STATUSES } from "../appointments/appointment-status";
import { SchedulingError } from "../appointments/scheduling-guard";
import { recalcComandaTotal } from "./comanda-items";
import { findReusableComandaTx, openComandaTx } from "./comanda-open";

/**
 * Quick 261217-dat: a comanda é uma por cliente por dia (quick 261124-owd) e a data do
 * fechamento sai do dia do atendimento (quick 261124-k9b). Quando um atendimento muda
 * de dia, só há dois destinos possíveis para ela:
 *
 * - nada fica para trás (todos os atendimentos da comanda estão mudando): a comanda
 *   viaja junto, mesmo código, nada a remanejar;
 * - sobra atendimento no dia de origem: este sai da comanda e entra na comanda da
 *   cliente no dia de destino — reaproveita a aberta, senão abre uma — levando os
 *   itens dele.
 *
 * Roda ANTES de mover: a busca pelo dia de destino precisa enxergar o atendimento
 * ainda no dia antigo, senão acharia a própria comanda de origem.
 */
export async function rebindComandaForDayTx(
  tx: TenantPrismaClient,
  a: {
    orgId: string;
    memberId: string;
    appointmentId: string;
    clientId: string;
    comandaId: string;
    newStart: Date;
    /** Atendimentos que estão mudando de dia nesta mesma operação. */
    movingIds: readonly string[];
  },
): Promise<string> {
  const rows = await tx.$queryRaw<{ status: string }[]>`
    SELECT status FROM comandas WHERE id = ${a.comandaId}::uuid FOR UPDATE`;
  const status = rows[0]?.status;
  if (!status || status !== "open") {
    if (status === "closed") {
      throw new SchedulingError(
        "COMANDA_CLOSED",
        "Reabra a comanda antes de mudar a data deste atendimento.",
        "date",
      );
    }
    return a.comandaId;
  }

  const staying = await tx.appointment.count({
    where: {
      comandaId: a.comandaId,
      id: { notIn: [...a.movingIds] },
      status: { in: [...BLOCKING_STATUSES] },
    },
  });
  if (staying === 0) return a.comandaId;

  const payments = await tx.comandaPayment.count({
    where: { comandaId: a.comandaId },
  });
  if (payments > 0) {
    throw new SchedulingError(
      "COMANDA_HAS_PAYMENTS",
      "Esta comanda já tem pagamento: remova o pagamento ou leve os outros atendimentos do dia junto.",
      "date",
    );
  }

  const target =
    (await findReusableComandaTx(tx, {
      clientId: a.clientId,
      startsAt: [a.newStart],
    })) ??
    (
      await openComandaTx(tx, {
        orgId: a.orgId,
        clientId: a.clientId,
        openedBy: a.memberId,
      })
    ).id;
  if (target === a.comandaId) return a.comandaId;

  await tx.comandaItem.updateMany({
    where: { appointmentId: a.appointmentId, comandaId: a.comandaId },
    data: { comandaId: target },
  });
  await tx.appointment.update({
    where: { id: a.appointmentId },
    data: { comandaId: target },
  });
  await recalcComandaTotal(tx, a.comandaId);
  await recalcComandaTotal(tx, target);
  return target;
}
