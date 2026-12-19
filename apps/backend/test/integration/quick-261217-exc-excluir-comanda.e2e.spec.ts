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

/** Ajuste de acesso por pessoa (member_access_overrides), como a tela de Perfis grava. */
async function setOverride(
  orgId: string,
  memberId: string,
  itemId: string,
  enabled: boolean,
): Promise<void> {
  await adminPrisma.$executeRawUnsafe(
    `INSERT INTO member_access_overrides (member_id, organization_id, item_id, enabled)
     VALUES ('${memberId}'::uuid, '${orgId}'::uuid, '${itemId}', ${enabled})
     ON CONFLICT (member_id, item_id)
     DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now()`,
  );
}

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
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM member_access_overrides WHERE organization_id = '${w.orgId}'::uuid`,
    );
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

  it('item "Excluir comanda" concedido libera a atendente; negado barra o gerente', async () => {
    const comandaId = await openWithItem();

    // O item "Comandas" já nasce ligado para a atendente (ela tem comanda.read), e isso
    // não dá excluir: o porteiro é o item de ação (261217-exc / armadilha do 261217-cct).
    await setOverride(w.orgId, w.members.attendant, 'fin-comandas', true);
    const aindaNao = await del(w.tokens.attendant, comandaId);
    expect(aindaNao.errors?.[0]?.message ?? '').toMatch(/permiss|forbidden|autoriz|área/i);

    await setOverride(w.orgId, w.members.attendant, 'excluir-comanda', true);
    const ok = (await del(w.tokens.attendant, comandaId)).data.deleteComanda as Payload;
    expect(ok.errors).toEqual([]);
    expect(ok.comanda!.status).toBe('cancelled');

    // E o caminho inverso: negar o item tira a exclusão do gerente.
    const outra = await openWithItem();
    await setOverride(w.orgId, w.members.manager, 'excluir-comanda', false);
    const barrado = await del(w.tokens.manager, outra);
    expect(barrado.errors?.[0]?.message ?? '').toMatch(/permiss|forbidden|autoriz|área/i);
    expect((await adminPrisma.comanda.findUnique({ where: { id: outra } }))!.status).toBe('open');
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

  /**
   * Quanto do offset pedido ainda cabe no dia local da org.
   * O fechamento compara DIA local (`America/Sao_Paulo`, ver comanda-close.ts):
   * um atendimento "daqui a 2h" criado às 22h30 nasce no dia seguinte e deixa de
   * ser do próprio dia. O CI roda em UTC e passou a cair nessa janela.
   */
  function aindaHoje(offsetMinutes: number): number {
    const [h, m] = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .format(new Date())
      .split(':')
      .map(Number);
    // Dois minutos de folga: o teste não pode virar o dia enquanto roda.
    return Math.max(0, Math.min(offsetMinutes, 24 * 60 - (h * 60 + m) - 2));
  }

  /** Agendamento ligado à comanda, com o item do serviço preso a ele (como a agenda cria). */
  async function linkAppointment(
    comandaId: string,
    status: string,
    offsetMinutes = 60,
  ): Promise<string> {
    const startsAt = new Date(Date.now() + aindaHoje(offsetMinutes) * 60_000);
    const appt = await adminPrisma.appointment.create({
      data: {
        organizationId: w.orgId,
        professionalId: w.members.proA,
        clientId: w.clientId,
        serviceId: w.serviceId,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 3_600_000),
        status,
        comandaId,
      },
      select: { id: true },
    });
    const item = await adminPrisma.comandaItem.findFirst({
      where: { comandaId, appointmentId: null },
      select: { id: true },
    });
    if (item) {
      await adminPrisma.comandaItem.update({
        where: { id: item.id },
        data: { appointmentId: appt.id },
      });
    }
    return appt.id;
  }

  it('agendamento ainda não iniciado é cancelado junto com a comanda', async () => {
    const comandaId = await openWithItem();
    const apptId = await linkAppointment(comandaId, 'scheduled');

    const ok = (await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload;
    expect(ok.errors).toEqual([]);
    expect(ok.comanda!.status).toBe('cancelled');

    const appt = (await adminPrisma.appointment.findUnique({ where: { id: apptId } }))!;
    expect(appt.status).toBe('cancelled');
    expect(appt.cancelReason).toBe(REASON);
    expect(appt.cancelledBy).toBe(w.members.manager);
    expect(
      (await adminPrisma.comanda.findUnique({ where: { id: comandaId } }))!.cancelReason,
    ).toBe(REASON);

    // O log conta a história dos dois lados.
    const actions = (
      await adminPrisma.auditLog.findMany({
        where: { organizationId: w.orgId },
        orderBy: { createdAt: 'asc' },
        select: { action: true, entityId: true },
      })
    ).filter((a) => a.action === 'appointment.cancel' || a.action === 'comanda.delete');
    expect(actions).toEqual([
      { action: 'appointment.cancel', entityId: apptId },
      { action: 'comanda.delete', entityId: comandaId },
    ]);
  });

  it('agendamento confirmado também cai junto', async () => {
    const comandaId = await openWithItem();
    const apptId = await linkAppointment(comandaId, 'confirmed');
    expect(((await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload).errors).toEqual(
      [],
    );
    expect((await adminPrisma.appointment.findUnique({ where: { id: apptId } }))!.status).toBe(
      'cancelled',
    );
  });

  it('atendimento em andamento bloqueia e não mexe na agenda', async () => {
    const comandaId = await openWithItem();
    const apptId = await linkAppointment(comandaId, 'in_progress');

    const blocked = (await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload;
    expect(blocked.errors[0].code).toBe('COMANDA_HAS_ACTIVE_APPOINTMENTS');
    expect(blocked.errors[0].message).toMatch(/em andamento/);
    expect((await adminPrisma.appointment.findUnique({ where: { id: apptId } }))!.status).toBe(
      'in_progress',
    );
    expect(
      (await adminPrisma.comanda.findUnique({ where: { id: comandaId } }))!.status,
    ).toBe('open');

    // Volta a ser possível quando o atendimento sai do ar na agenda.
    await adminPrisma.appointment.update({
      where: { id: apptId },
      data: { status: 'scheduled' },
    });
    expect(((await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload).errors).toEqual(
      [],
    );
  });

  it('agendamento já cancelado não impede nem é mexido de novo', async () => {
    const comandaId = await openWithItem();
    const apptId = await linkAppointment(comandaId, 'scheduled');
    const cancelledAt = new Date('2026-12-01T12:00:00.000Z');
    await adminPrisma.appointment.update({
      where: { id: apptId },
      data: { status: 'cancelled', cancelledAt, cancelReason: 'Cliente desmarcou' },
    });

    expect(((await del(w.tokens.manager, comandaId)).data.deleteComanda as Payload).errors).toEqual(
      [],
    );
    const appt = (await adminPrisma.appointment.findUnique({ where: { id: apptId } }))!;
    expect(appt.cancelReason).toBe('Cliente desmarcou');
    expect(appt.cancelledAt!.toISOString()).toBe(cancelledAt.toISOString());
  });

  it('fechar não conclui atendimento de outro dia, mas conclui o do próprio dia', async () => {
    const comandaId = await openWithItem();
    // Um atendimento hoje mais tarde e outro daqui a três meses, na mesma comanda.
    const hoje = await linkAppointment(comandaId, 'scheduled', 120);
    const marco = await adminPrisma.appointment.create({
      data: {
        organizationId: w.orgId,
        professionalId: w.members.proB,
        clientId: w.clientId,
        serviceId: w.serviceBId,
        startsAt: new Date(Date.now() + 90 * 86_400_000),
        endsAt: new Date(Date.now() + 90 * 86_400_000 + 3_600_000),
        status: 'scheduled',
        comandaId,
      },
      select: { id: true },
    });

    const att = gqlAs(w, w.tokens.attendant);
    expect(
      ((await att(ADD_PAY, { i: { comandaId, method: 'pix', amount: '100.00' } })).data
        .addComandaPayment as Payload).errors,
    ).toEqual([]);
    expect(((await att(CLOSE, { id: comandaId })).data.closeComanda as Payload).errors).toEqual([]);

    expect((await adminPrisma.appointment.findUnique({ where: { id: hoje } }))!.status).toBe(
      'completed',
    );
    // O de março não aconteceu: fechar a comanda hoje não pode realizá-lo (261217-exc).
    expect((await adminPrisma.appointment.findUnique({ where: { id: marco.id } }))!.status).toBe(
      'scheduled',
    );
  });

  it('atendimento de outro dia JÁ EM ANDAMENTO conclui no fechamento', async () => {
    const comandaId = await openWithItem();
    // Alguém apertou "iniciar" num atendimento marcado para daqui a três meses: aconteceu.
    const futuro = await adminPrisma.appointment.create({
      data: {
        organizationId: w.orgId,
        professionalId: w.members.proB,
        clientId: w.clientId,
        serviceId: w.serviceBId,
        startsAt: new Date(Date.now() + 90 * 86_400_000),
        endsAt: new Date(Date.now() + 90 * 86_400_000 + 3_600_000),
        status: 'in_progress',
        comandaId,
      },
      select: { id: true },
    });

    const att = gqlAs(w, w.tokens.attendant);
    expect(
      ((await att(ADD_PAY, { i: { comandaId, method: 'pix', amount: '100.00' } })).data
        .addComandaPayment as Payload).errors,
    ).toEqual([]);
    expect(((await att(CLOSE, { id: comandaId })).data.closeComanda as Payload).errors).toEqual([]);

    expect((await adminPrisma.appointment.findUnique({ where: { id: futuro.id } }))!.status).toBe(
      'completed',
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
