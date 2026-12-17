import type { TenantPrismaClient } from '../database/types';
import { ComandaError } from './comanda-items';
import { deleteComandaTx } from './comanda-delete';

type World = {
  comanda?: { id: string; code: string; status: string; total: string } | null;
  payments?: number;
  appointments?: number;
};

const NOW = new Date('2026-12-17T12:00:00.000Z');

function makeTx(w: World) {
  const executeRaw = jest.fn().mockResolvedValue(1);
  const auditCreate = jest.fn().mockResolvedValue({});
  const apptCount = jest.fn().mockResolvedValue(w.appointments ?? 0);
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue(w.comanda ? [w.comanda] : []),
    $executeRaw: executeRaw,
    comandaPayment: { count: jest.fn().mockResolvedValue(w.payments ?? 0) },
    appointment: { count: apptCount },
    auditLog: { create: auditCreate },
  } as unknown as TenantPrismaClient;
  return { tx, executeRaw, auditCreate, apptCount };
}

const open = { id: 'cm1', code: 'C-2026-001', status: 'open', total: '135.00' };

const run = (w: World, reason = 'Comanda aberta por engano') =>
  deleteComandaTx(makeTx(w).tx, 'org1', 'me1', 'cm1', reason, NOW);

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'NO_ERROR';
  } catch (e) {
    return e instanceof ComandaError ? e.code : `OTHER:${String(e)}`;
  }
}

describe('deleteComandaTx (quick 261217-exc)', () => {
  it('motivo curto é recusado antes de qualquer leitura', async () => {
    const { tx, executeRaw } = makeTx({ comanda: open });
    expect(await codeOf(deleteComandaTx(tx, 'org1', 'me1', 'cm1', '  ', NOW))).toBe(
      'REASON_REQUIRED',
    );
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(executeRaw).not.toHaveBeenCalled();
  });

  it('comanda inexistente', async () => {
    expect(await codeOf(run({ comanda: null }))).toBe('NOT_FOUND');
  });

  it('comanda fechada manda reabrir antes', async () => {
    expect(await codeOf(run({ comanda: { ...open, status: 'closed' } }))).toBe('COMANDA_CLOSED');
  });

  it('comanda já excluída', async () => {
    expect(await codeOf(run({ comanda: { ...open, status: 'cancelled' } }))).toBe(
      'COMANDA_ALREADY_CANCELLED',
    );
  });

  it('comanda com pagamento lançado', async () => {
    expect(await codeOf(run({ comanda: open, payments: 1 }))).toBe('COMANDA_HAS_PAYMENTS');
  });

  it('comanda com agendamento ativo', async () => {
    expect(await codeOf(run({ comanda: open, appointments: 1 }))).toBe(
      'COMANDA_HAS_APPOINTMENTS',
    );
  });

  it('comanda aberta e limpa: cancela e audita', async () => {
    const { tx, executeRaw, auditCreate, apptCount } = makeTx({ comanda: open });
    await deleteComandaTx(tx, 'org1', 'me1', 'cm1', '  Aberta por engano  ', NOW);
    expect(executeRaw).toHaveBeenCalledTimes(1);
    // Só agendamento que ocupa a agenda bloqueia; cancelado/no-show não.
    expect(apptCount).toHaveBeenCalledWith({
      where: { comandaId: 'cm1', status: { in: ['scheduled', 'confirmed', 'in_progress', 'completed'] } },
    });
    expect(auditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: 'org1',
        actorMemberId: 'me1',
        action: 'comanda.delete',
        entityType: 'comanda',
        entityId: 'cm1',
        reason: 'Aberta por engano',
        metadata: { code: 'C-2026-001', total: '135.00' },
      }),
    });
  });
});
