import { adminPrisma } from './setup';
import {
  createPhase3World,
  destroyPhase3World,
  gqlAs,
  type Phase3World,
} from './helpers/phase3-fixtures';
import { deletePhase3Rows } from './helpers/phase3-cleanup';
import {
  ADD_ITEM,
  ADD_PAY,
  CLOSE,
  OPEN,
  PAYLOAD,
  type Payload,
} from './helpers/phase3-comanda-flow';

// quick 261217-exc: excluir comanda = cancelar (soft delete), só aberta, sem pagamento
// e sem agendamento ativo.

const DELETE = `mutation($i: DeleteComandaInput!) { deleteComanda(input: $i) { ${PAYLOAD} } }`;
const LIST = `query($f: String!, $t: String!, $s: String) {
  comandas(from: $f, to: $t, status: $s) { id code status }
}`;
const SUMMARY = `query($f: String!, $t: String!) {
  financialSummary(from: $f, to: $t, granularity: "day") { billedTotal closedComandas }
}`;

const REASON = 'Comanda aberta por engano';

function localDay(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);
}

describe('quick 261217-exc - excluir comanda', () => {
  let w: Phase3World;
  const filter = `SELECT id FROM organizations WHERE legal_name LIKE 'q17exc-%'`;
  const range = { f: localDay(-1), t: localDay(2) };

  beforeAll(async () => {
    w = await createPhase3World('q17exc');
  });
  afterAll(async () => {
    await destroyPhase3World(w);
  });
  afterEach(async () => {
    await deletePhase3Rows(filter);
    await adminPrisma.appointment.deleteMany({ where: { organizationId: w.orgId } });
    await adminPrisma.auditLog.deleteMany({ where: { organizationId: w.orgId } });
  });

  const del = (token: string, id: string, reason = REASON) =>
    gqlAs(w, token)(DELETE, { i: { id, reason } });

  /** Comanda aberta com um serviço de R$ 100, sem agendamento e sem pagamento. */
  async function openWithItem(): Promise<string> {
    const att = gqlAs(w, w.tokens.attendant);
    const opened = (await att(OPEN, { i: { clientId: w.clientId } })).data
      .openWalkInComanda as Payload;
    expect(opened.errors).toEqual([]);
    const comandaId = opened.comanda!.id;
    const added = (
      await att(ADD_ITEM, {
        i: {
          comandaId,
          kind: 'service',
          serviceId: w.serviceId,
          professionalId: w.members.proA,
          quantity: 1,
        },
      })
    ).data.addComandaItem as Payload;
    expect(added.errors).toEqual([]);
    return comandaId;
  }

  it('atendente não exclui; gerente exclui, grava motivo e audita', async () => {
    const comandaId = await openWithItem();

    const denied = await del(w.tokens.attendant, comandaId);
    expect(denied.errors?.[0]?.message ?? '').toMatch(/permiss|forbidden|autoriz/i);
    expect(
      (await adminPrisma.comanda.findUnique({ where: { id: comandaId } }))!.status,
    ).toBe('open');

    const ok = (await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload;
    expect(ok.errors).toEqual([]);
    expect(ok.comanda!.status).toBe('cancelled');

    const row = (await adminPrisma.comanda.findUnique({ where: { id: comandaId } }))!;
    expect(row.status).toBe('cancelled');
    expect(row.cancelReason).toBe(REASON);
    expect(row.cancelledAt).not.toBeNull();
    // Itens continuam no banco: exclusão é lógica, o registro segue auditável.
    expect(await adminPrisma.comandaItem.count({ where: { comandaId } })).toBe(1);

    const audit = await adminPrisma.auditLog.findMany({
      where: { organizationId: w.orgId, action: 'comanda.delete', entityId: comandaId },
    });
    expect(audit).toHaveLength(1);
    expect(audit[0].reason).toBe(REASON);
    expect(audit[0].actorMemberId).toBe(w.members.manager);
  });

  it('motivo é obrigatório e a segunda exclusão é recusada', async () => {
    const comandaId = await openWithItem();

    const noReason = (await del(w.tokens.manager, comandaId, '  ')).data
      .deleteComanda as Payload;
    expect(noReason.errors[0].code).toBe('REASON_REQUIRED');
    expect(
      (await adminPrisma.comanda.findUnique({ where: { id: comandaId } }))!.status,
    ).toBe('open');

    expect(((await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload).errors).toEqual(
      [],
    );
    const again = (await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload;
    expect(again.errors[0].code).toBe('COMANDA_ALREADY_CANCELLED');
  });

  it('comanda com pagamento lançado só depois de remover o pagamento', async () => {
    const comandaId = await openWithItem();
    const paid = (
      await gqlAs(w, w.tokens.attendant)(ADD_PAY, {
        i: { comandaId, method: 'pix', amount: '100.00' },
      })
    ).data.addComandaPayment as Payload;
    expect(paid.errors).toEqual([]);

    const blocked = (await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload;
    expect(blocked.errors[0].code).toBe('COMANDA_HAS_PAYMENTS');
    expect(
      (await adminPrisma.comanda.findUnique({ where: { id: comandaId } }))!.status,
    ).toBe('open');

    const paymentId = paid.comanda!.payments[0].id;
    const removed = (
      await gqlAs(w, w.tokens.attendant)(
        `mutation($c: UUID!, $p: UUID!) { removeComandaPayment(comandaId: $c, paymentId: $p) { ${PAYLOAD} } }`,
        { c: comandaId, p: paymentId },
      )
    ).data.removeComandaPayment as Payload;
    expect(removed.errors).toEqual([]);
    expect(((await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload).errors).toEqual(
      [],
    );
  });

  it('comanda com agendamento ativo manda cancelar na agenda', async () => {
    const comandaId = await openWithItem();
    const startsAt = new Date(Date.now() + 3_600_000);
    const appt = await adminPrisma.appointment.create({
      data: {
        organizationId: w.orgId,
        professionalId: w.members.proA,
        clientId: w.clientId,
        serviceId: w.serviceId,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 3_600_000),
        status: 'scheduled',
        comandaId,
      },
      select: { id: true },
    });

    const blocked = (await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload;
    expect(blocked.errors[0].code).toBe('COMANDA_HAS_APPOINTMENTS');

    // Agendamento cancelado não ocupa mais a agenda: a comanda volta a poder ser excluída.
    await adminPrisma.appointment.update({
      where: { id: appt.id },
      data: { status: 'cancelled', cancelledAt: new Date() },
    });
    expect(((await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload).errors).toEqual(
      [],
    );
  });

  it('comanda fechada pede reabertura e não entra no faturamento depois de excluída', async () => {
    const comandaId = await openWithItem();
    const att = gqlAs(w, w.tokens.attendant);
    expect(
      ((await att(ADD_PAY, { i: { comandaId, method: 'pix', amount: '100.00' } })).data
        .addComandaPayment as Payload).errors,
    ).toEqual([]);
    expect(((await att(CLOSE, { id: comandaId })).data.closeComanda as Payload).errors).toEqual([]);

    const closed = (await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload;
    expect(closed.errors[0].code).toBe('COMANDA_CLOSED');

    const before = (await gqlAs(w, w.tokens.manager)(SUMMARY, range)).data.financialSummary as {
      billedTotal: string;
      closedComandas: number;
    };
    expect(before.closedComandas).toBe(1);

    // Reabrir, tirar o pagamento e excluir: some do faturamento e da lista de abertas.
    expect(
      (
        (
          await gqlAs(w, w.tokens.manager)(
            `mutation($i: ReopenComandaInput!) { reopenComanda(input: $i) { ${PAYLOAD} } }`,
            { i: { id: comandaId, reason: 'Comanda errada' } },
          )
        ).data.reopenComanda as Payload
      ).errors,
    ).toEqual([]);
    const payments = await adminPrisma.comandaPayment.findMany({ where: { comandaId } });
    for (const p of payments) {
      expect(
        (
          (
            await att(
              `mutation($c: UUID!, $p: UUID!) { removeComandaPayment(comandaId: $c, paymentId: $p) { ${PAYLOAD} } }`,
              { c: comandaId, p: p.id },
            )
          ).data.removeComandaPayment as Payload
        ).errors,
      ).toEqual([]);
    }
    expect(((await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload).errors).toEqual(
      [],
    );

    const after = (await gqlAs(w, w.tokens.manager)(SUMMARY, range)).data.financialSummary as {
      billedTotal: string;
      closedComandas: number;
    };
    expect(after.closedComandas).toBe(0);

    const open = (await gqlAs(w, w.tokens.manager)(LIST, { ...range, s: 'open' })).data
      .comandas as { id: string }[];
    expect(open.map((c) => c.id)).not.toContain(comandaId);
    const cancelled = (await gqlAs(w, w.tokens.manager)(LIST, { ...range, s: 'cancelled' })).data
      .comandas as { id: string }[];
    expect(cancelled.map((c) => c.id)).toContain(comandaId);
  });
});
