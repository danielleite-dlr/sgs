import type { TenantPrismaClient } from '../database/types';
import { ComandaError } from './comanda-items';
import { busyAppointmentMessage, deleteComandaTx } from './comanda-delete';

const cancelAppointmentTx = jest.fn();
jest.mock('../appointments/appointment-cancel', () => ({
  cancelAppointmentTx: (...args: unknown[]) => cancelAppointmentTx(...args),
}));

type World = {
  comanda?: { id: string; code: string; status: string; total: string } | null;
  payments?: number;
  appointments?: { id: string; status: string }[];
};

const NOW = new Date('2026-12-17T12:00:00.000Z');

function makeTx(w: World) {
  const executeRaw = jest.fn().mockResolvedValue(1);
  const auditCreate = jest.fn().mockResolvedValue({});
  const apptFindMany = jest.fn().mockResolvedValue(w.appointments ?? []);
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue(w.comanda ? [w.comanda] : []),
    $executeRaw: executeRaw,
    comandaPayment: { count: jest.fn().mockResolvedValue(w.payments ?? 0) },
    appointment: { findMany: apptFindMany },
    auditLog: { create: auditCreate },
  } as unknown as TenantPrismaClient;
  return { tx, executeRaw, auditCreate, apptFindMany };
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

async function messageOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'NO_ERROR';
  } catch (e) {
    return e instanceof ComandaError ? e.message : String(e);
  }
}

describe('deleteComandaTx (quick 261217-exc)', () => {
  beforeEach(() => cancelAppointmentTx.mockReset());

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

  it('atendimento em andamento bloqueia e não cancela nada', async () => {
    const w = { comanda: open, appointments: [{ id: 'a1', status: 'in_progress' }] };
    expect(await codeOf(run(w))).toBe('COMANDA_HAS_ACTIVE_APPOINTMENTS');
    expect(await messageOf(run(w))).toMatch(/em andamento/);
    expect(cancelAppointmentTx).not.toHaveBeenCalled();
  });

  it('atendimento concluído bloqueia com a mensagem própria', async () => {
    const w = { comanda: open, appointments: [{ id: 'a1', status: 'completed' }] };
    expect(await codeOf(run(w))).toBe('COMANDA_HAS_ACTIVE_APPOINTMENTS');
    expect(await messageOf(run(w))).toMatch(/concluído/);
  });

  it('em andamento manda a mensagem de andamento mesmo junto de um concluído', () => {
    expect(busyAppointmentMessage(['completed', 'in_progress'])).toMatch(/em andamento/);
    expect(busyAppointmentMessage(['completed'])).toMatch(/concluído/);
  });

  it('agendado e confirmado são cancelados junto, com o mesmo motivo', async () => {
    const { tx, executeRaw, auditCreate } = makeTx({
      comanda: open,
      appointments: [
        { id: 'a1', status: 'scheduled' },
        { id: 'a2', status: 'confirmed' },
      ],
    });
    const r = await deleteComandaTx(tx, 'org1', 'me1', 'cm1', '  Aberta por engano  ', NOW);

    expect(r.cancelledAppointmentIds).toEqual(['a1', 'a2']);
    expect(cancelAppointmentTx).toHaveBeenCalledTimes(2);
    expect(cancelAppointmentTx).toHaveBeenNthCalledWith(1, tx, {
      appointmentId: 'a1',
      memberId: 'me1',
      reason: 'Aberta por engano',
    });
    expect(executeRaw).toHaveBeenCalledTimes(1);

    const actions = auditCreate.mock.calls.map((c) => c[0].data.action);
    expect(actions).toEqual(['appointment.cancel', 'appointment.cancel', 'comanda.delete']);
    expect(auditCreate).toHaveBeenLastCalledWith({
      data: expect.objectContaining({
        organizationId: 'org1',
        actorMemberId: 'me1',
        action: 'comanda.delete',
        entityType: 'comanda',
        entityId: 'cm1',
        reason: 'Aberta por engano',
        metadata: {
          code: 'C-2026-001',
          total: '135.00',
          cancelledAppointmentIds: ['a1', 'a2'],
        },
      }),
    });
  });

  it('comanda sem agendamento: cancela sozinha, sem tocar na agenda', async () => {
    const { tx, executeRaw } = makeTx({ comanda: open });
    const r = await deleteComandaTx(tx, 'org1', 'me1', 'cm1', 'Aberta por engano', NOW);
    expect(r.cancelledAppointmentIds).toEqual([]);
    expect(cancelAppointmentTx).not.toHaveBeenCalled();
    expect(executeRaw).toHaveBeenCalledTimes(1);
  });

  it('só agendamento que ocupa a agenda é considerado', async () => {
    const { tx, apptFindMany } = makeTx({ comanda: open });
    await deleteComandaTx(tx, 'org1', 'me1', 'cm1', 'Aberta por engano', NOW);
    expect(apptFindMany).toHaveBeenCalledWith({
      where: {
        comandaId: 'cm1',
        status: { in: ['scheduled', 'confirmed', 'in_progress', 'completed'] },
      },
      select: { id: true, status: true },
      orderBy: { startsAt: 'asc' },
    });
  });
});
