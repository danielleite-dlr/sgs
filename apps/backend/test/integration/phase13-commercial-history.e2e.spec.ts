import { adminPrisma } from './setup';
import {
  createPhase9World,
  destroyPhase9World,
  gqlAs,
  insertDealRow,
  insertLeadRow,
  stageIdOf,
  type Phase9World,
} from './helpers/phase9-fixtures';

type Gql = (q: string, v?: Record<string, unknown>) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const MOVE = `mutation($id: UUID!, $s: UUID!) { moveCommercialDeal(id: $id, stageId: $s) { errors { code } } }`;
const ASSIGN = `mutation($id: UUID!, $m: UUID) { assignCommercialDeal(id: $id, assigneeMemberId: $m) { errors { code } } }`;
const UPDATE = `mutation($i: UpdateCommercialDealInput!) { updateCommercialDeal(input: $i) { errors { code } } }`;
const LOSE = `mutation($id: UUID!) { loseCommercialDeal(id: $id, reasonCode: "price") { errors { code } } }`;
const INTERACT = `mutation($i: CreateCommercialInteractionInput!) {
  createCommercialInteraction(input: $i) { interaction { id } errors { code } }
}`;
const DELETE = `mutation($id: UUID!) { deleteCommercialInteraction(id: $id) { ok errors { code } } }`;
const REMINDER = `mutation($i: CreateCommercialReminderInput!) {
  createCommercialReminder(input: $i) { reminder { id source } errors { code } }
}`;
const COMPLETE = `mutation($id: UUID!) { completeCommercialReminder(id: $id, completed: true) { errors { code } } }`;
const DASH = `query { commercialDashboard(periodDays: 30) { interactionsToday } }`;

const DAY = 86_400_000;

describe('histórico automático e cadência de follow-up', () => {
  let w: Phase9World;
  let asManager: Gql;

  beforeAll(async () => {
    w = await createPhase9World('p13hist');
    asManager = gqlAs(w, w.tokens.manager);
  });

  afterAll(async () => {
    await destroyPhase9World(w);
  });

  const history = (dealId: string) =>
    adminPrisma.commercialInteraction.findMany({
      where: { dealId, type: 'system' },
      orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }],
    });
  const autoReminders = (dealId: string) =>
    adminPrisma.commercialReminder.findMany({
      where: { dealId, source: 'auto' },
      orderBy: { createdAt: 'asc' },
    });

  it('mover, trocar responsável e editar gravam o histórico; sem mudança não grava', async () => {
    const leadId = await insertLeadRow(w);
    const dealId = await insertDealRow(w, { leadId });
    const contato = await stageIdOf(w.orgId, 'Contato');

    expect((await asManager(MOVE, { id: dealId, s: contato })).data.moveCommercialDeal.errors).toEqual([]);
    await asManager(ASSIGN, { id: dealId, m: w.members.attendant });
    await asManager(UPDATE, { i: { id: dealId, location: 'Igreja Matriz' } });
    await asManager(UPDATE, { i: { id: dealId, location: 'Igreja Matriz' } }); // igual: não grava

    const h = await history(dealId);
    expect(h.map((e) => e.notes)).toEqual([
      'Etapa: Novo → Contato.',
      expect.stringMatching(/^Atendimento transferido para .+ \(antes: sem responsável\)\.$/),
      'Dados atualizados: local — → Igreja Matriz.',
    ]);
    expect(h.every((e) => e.createdBy === w.members.manager)).toBe(true);

    // histórico não é contato: não mexe no último contato nem pode ser apagado
    const deal = await adminPrisma.commercialDeal.findUniqueOrThrow({ where: { id: dealId } });
    expect(deal.lastInteractionAt).toBeNull();
    const del = await asManager(DELETE, { id: h[0].id });
    expect(del.data.deleteCommercialInteraction.errors[0].code).toBe('FORBIDDEN_ROLE');
  });

  it('histórico não entra na contagem de interações do painel', async () => {
    const before = (await asManager(DASH)).data.commercialDashboard.interactionsToday;
    const leadId = await insertLeadRow(w);
    const dealId = await insertDealRow(w, { leadId });
    await asManager(MOVE, { id: dealId, s: await stageIdOf(w.orgId, 'Proposta') });
    const after = (await asManager(DASH)).data.commercialDashboard.interactionsToday;
    expect(after).toBe(before);
  });

  it('contato sem lembrete pendente agenda o follow-up; com pendente não agenda', async () => {
    const leadId = await insertLeadRow(w);
    const dealId = await insertDealRow(w, { leadId, assignee: w.members.attendant });

    const r = await asManager(INTERACT, { i: { leadId, dealId, type: 'call', notes: 'oi' } });
    expect(r.data.createCommercialInteraction.errors).toEqual([]);
    let auto = await autoReminders(dealId);
    expect(auto).toHaveLength(1);
    expect(auto[0].createdBy).toBe(w.members.attendant); // fica com a responsável
    const days = (auto[0].dueAt.getTime() - Date.now()) / DAY;
    expect(days).toBeGreaterThan(0);
    expect(days).toBeLessThan(2.1);

    // ainda pendente: novo contato não cria outro
    await asManager(INTERACT, { i: { leadId, dealId, type: 'whatsapp' } });
    expect(await autoReminders(dealId)).toHaveLength(1);

    // resolvido: o próximo da cadência (2 dias)
    await asManager(COMPLETE, { id: auto[0].id });
    await asManager(INTERACT, { i: { leadId, dealId, type: 'call' } });
    auto = await autoReminders(dealId);
    expect(auto).toHaveLength(2);
    expect(auto[1].dueAt.getTime()).toBeGreaterThan(auto[0].dueAt.getTime());

    // "próximo contato em" já cria lembrete: a cadência não duplica
    const leadB = await insertLeadRow(w);
    const dealB = await insertDealRow(w, { leadId: leadB });
    await asManager(INTERACT, {
      i: {
        leadId: leadB,
        dealId: dealB,
        type: 'call',
        nextContactAt: new Date(Date.now() + 3 * DAY).toISOString(),
      },
    });
    expect(await autoReminders(dealB)).toHaveLength(0);
  });

  it('a cadência para depois do 5º automático na etapa e recomeça ao mudar de etapa', async () => {
    const leadId = await insertLeadRow(w);
    const dealId = await insertDealRow(w, { leadId });
    for (let i = 0; i < 6; i++) {
      await asManager(INTERACT, { i: { leadId, dealId, type: 'call' } });
      await adminPrisma.commercialReminder.updateMany({
        where: { dealId, completedAt: null },
        data: { completedAt: new Date() },
      });
    }
    expect(await autoReminders(dealId)).toHaveLength(5);

    await asManager(MOVE, { id: dealId, s: await stageIdOf(w.orgId, 'Negociação') });
    expect(await autoReminders(dealId)).toHaveLength(6); // mudança de etapa agenda (1 dia)
  });

  it('perder o negócio grava o motivo e conclui os follow-ups automáticos', async () => {
    const leadId = await insertLeadRow(w);
    const dealId = await insertDealRow(w, { leadId });
    await asManager(INTERACT, { i: { leadId, dealId, type: 'call' } });
    expect((await autoReminders(dealId)).filter((r) => !r.completedAt)).toHaveLength(1);
    await asManager(LOSE, { id: dealId });
    expect((await autoReminders(dealId)).filter((r) => !r.completedAt)).toHaveLength(0);
    const h = await history(dealId);
    expect(h.at(-1)?.notes).toBe('Negócio perdido. Motivo: Preço.');
  });

  it('lembrete manual do lead é registrado no histórico (agendado e resolvido)', async () => {
    const leadId = await insertLeadRow(w);
    const dealId = await insertDealRow(w, { leadId });
    const c = await asManager(REMINDER, {
      i: { title: 'Enviar proposta', dueAt: new Date(Date.now() + DAY).toISOString(), dealId },
    });
    expect(c.data.createCommercialReminder.reminder.source).toBe('manual');
    await asManager(COMPLETE, { id: c.data.createCommercialReminder.reminder.id });
    const notes = (await history(dealId)).map((e) => e.notes);
    expect(notes[0]).toMatch(/^Lembrete agendado: "Enviar proposta" para \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}\.$/);
    expect(notes[1]).toBe('Lembrete resolvido: "Enviar proposta".');
  });
});
