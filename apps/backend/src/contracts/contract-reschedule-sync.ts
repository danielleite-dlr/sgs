import type { TenantPrismaClient } from '../database/types';
import { refreshContractVersionTx } from './contract-render';
import { balanceDueDate } from './domain/contract-math';

/**
 * O contrato acompanhando a remarcação do evento (261222-edc).
 *
 * Antes, mudar a data do evento em Grupos de Noiva não tocava no contrato vivo: o
 * `balance_due_date` continuava contado a partir da data antiga e a versão vigente — a
 * que a noiva recebeu e aceitou — seguia com a data velha no texto, até que alguém
 * abrisse o contrato e salvasse qualquer coisa. O comentário em `updateBridalGroup`
 * dizia que a fase 04-06 recalculava o prazo, mas esse recálculo só existe dentro do
 * `updateTx` do contrato.
 *
 * `refreshContractVersionTx` compara o sha do texto vivo com o da versão vigente, então
 * nada acontece quando a data não entra no contrato renderizado.
 */

/** Estados em que o contrato ainda pode ganhar versão (espelha EDITABLE do service). */
const EDITABLE = ['draft', 'awaiting_acceptance', 'active'];

export async function syncContractAfterRescheduleTx(
  tx: TenantPrismaClient,
  orgId: string,
  memberId: string,
  groupId: string,
): Promise<void> {
  const contract = await tx.contract.findFirst({
    where: { bridalGroupId: groupId, status: { in: EDITABLE } },
    select: { id: true, status: true, balanceDueDaysBefore: true },
  });
  if (!contract) return;

  const group = await tx.bridalGroup.findUniqueOrThrow({
    where: { id: groupId },
    select: { eventDate: true },
  });
  const due = balanceDueDate(
    group.eventDate.toISOString().slice(0, 10),
    contract.balanceDueDaysBefore,
  );
  await tx.contract.update({
    where: { id: contract.id },
    data: { balanceDueDate: new Date(`${due}T00:00:00.000Z`) },
  });

  const { created } = await refreshContractVersionTx(tx, orgId, contract.id, memberId);
  if (!created) return;

  // o texto mudou: o que estiver em mãos da noiva não vale mais — mesma regra de
  // qualquer edição de contrato (nova versão revoga os links e pede novo aceite).
  await tx.contractAccessToken.updateMany({
    where: { contractId: contract.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (contract.status !== 'draft') {
    await tx.contract.update({
      where: { id: contract.id },
      data: { status: 'awaiting_acceptance' },
    });
  }
}
