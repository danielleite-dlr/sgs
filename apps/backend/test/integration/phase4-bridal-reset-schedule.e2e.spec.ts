import { adminPrisma } from './setup';
import {
  createPhase4World,
  destroyPhase4World,
  gqlAs,
  insertBridalGroupRow,
  type Phase4World,
} from './helpers/phase4-fixtures';
import { deletePhase4Rows } from './helpers/phase4-cleanup';

/** Quick 261218-rfz: refazer a agenda do evento devolve o grupo ao painel de sugestão. */
const SCHEDULE = `mutation($input: ScheduleBridalEventInput!) {
  scheduleBridalEvent(input: $input) {
    appointmentIds
    errors { code message field }
  }
}`;
const RESET = `mutation($groupId: UUID!) {
  resetBridalEventSchedule(groupId: $groupId) {
    group { id appointmentCount appointments { id status purpose } }
    errors { code message field }
  }
}`;

type GqlErrors = { message: string; extensions?: Record<string, unknown> }[];
const code = (res: { errors?: GqlErrors }) => res.errors?.[0]?.extensions?.code;

function localDay(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);
}
function at(day: string, hh: number, mm = 0): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${day}T${p(hh + 3)}:${p(mm)}:00.000Z`;
}

describe('Fase 4 - refazer a agenda do evento (quick 261218-rfz)', () => {
  let w: Phase4World;
  const orgFilter = `SELECT id FROM organizations WHERE legal_name LIKE 'p4reset-%'`;
  const eventDay = localDay(70);
  const trialDay = localDay(40);

  beforeAll(async () => {
    w = await createPhase4World('p4reset');
  });
  afterAll(async () => {
    await destroyPhase4World(w);
  });
  afterEach(async () => {
    await deletePhase4Rows(orgFilter);
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM appointments WHERE organization_id = '${w.orgId}'::uuid`,
    );
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM time_blocks WHERE organization_id = '${w.orgId}'::uuid`,
    );
  });

  const att = () => gqlAs(w, w.tokens.attendant);

  type Group = Awaited<ReturnType<typeof insertBridalGroupRow>>;
  const eventItems = (g: Group) => [
    {
      groupMemberId: g.brideMemberId,
      serviceId: w.serviceId,
      professionalId: w.members.proA,
      startsAt: at(eventDay, 9),
      endsAt: at(eventDay, 10),
    },
    {
      groupMemberId: g.companionMemberIds[0],
      serviceId: w.serviceBId,
      professionalId: w.members.proB,
      startsAt: at(eventDay, 10),
      endsAt: at(eventDay, 10, 30),
    },
  ];

  const schedule = async (input: Record<string, unknown>) =>
    (await att()(SCHEDULE, { input })).data.scheduleBridalEvent as {
      appointmentIds: string[];
      errors: { code: string }[];
    };
  const reset = async (groupId: string) =>
    (await att()(RESET, { groupId })).data.resetBridalEventSchedule as {
      group: { appointmentCount: number; appointments: { status: string; purpose: string }[] } | null;
      errors: { code: string; message: string; field: string | null }[];
    };

  it('cancela os agendamentos do evento, zera a contagem e apaga os deslocamentos', async () => {
    const g = await insertBridalGroupRow(w, {
      companions: 1,
      eventDate: eventDay,
      locationKind: 'external',
      travelBefore: 30,
      travelAfter: 30,
    });
    expect((await schedule({ groupId: g.groupId, items: eventItems(g) })).errors).toEqual([]);
    expect(
      await adminPrisma.timeBlock.count({
        where: { bridalGroupId: g.groupId, kind: 'deslocamento' },
      }),
    ).toBeGreaterThan(0);

    const r = await reset(g.groupId);
    expect(r.errors).toEqual([]);
    expect(r.group!.appointmentCount).toBe(0);

    const rows = await adminPrisma.appointment.findMany({
      where: { bridalGroupId: g.groupId },
    });
    expect(rows).toHaveLength(2);
    expect(rows.every((a) => a.status === 'cancelled')).toBe(true);
    expect(rows.every((a) => a.cancelReason === 'Refazer a agenda do evento')).toBe(true);
    expect(
      await adminPrisma.timeBlock.count({
        where: { bridalGroupId: g.groupId, kind: 'deslocamento' },
      }),
    ).toBe(0);
  });

  it('o teste da noiva fica de pé', async () => {
    const g = await insertBridalGroupRow(w, { companions: 1, eventDate: eventDay });
    expect((await schedule({ groupId: g.groupId, items: eventItems(g) })).errors).toEqual([]);
    const trial = await schedule({
      groupId: g.groupId,
      items: [
        {
          groupMemberId: g.brideMemberId,
          serviceId: w.serviceId,
          professionalId: w.members.proA,
          startsAt: at(trialDay, 10),
          endsAt: at(trialDay, 11),
          purpose: 'trial',
        },
      ],
    });
    expect(trial.errors).toEqual([]);

    const r = await reset(g.groupId);
    expect(r.errors).toEqual([]);
    const live = r.group!.appointments.filter((a) => a.status !== 'cancelled');
    expect(live).toHaveLength(1);
    expect(live[0].purpose).toBe('trial');
  });

  it('grupo sem agenda do evento recusa com NO_EVENT_SCHEDULE; refazer duas vezes também', async () => {
    const g = await insertBridalGroupRow(w, { companions: 1, eventDate: eventDay });
    const vazio = await reset(g.groupId);
    expect(vazio.errors[0]).toMatchObject({ code: 'NO_EVENT_SCHEDULE' });

    expect((await schedule({ groupId: g.groupId, items: eventItems(g) })).errors).toEqual([]);
    expect((await reset(g.groupId)).errors).toEqual([]);
    expect((await reset(g.groupId)).errors[0]).toMatchObject({ code: 'NO_EVENT_SCHEDULE' });
  });

  it('atendimento já concluído barra com SCHEDULE_COMPLETED', async () => {
    const g = await insertBridalGroupRow(w, { companions: 1, eventDate: eventDay });
    const ok = await schedule({ groupId: g.groupId, items: eventItems(g) });
    expect(ok.errors).toEqual([]);
    await adminPrisma.appointment.update({
      where: { id: ok.appointmentIds[0] },
      data: { status: 'completed' },
    });

    const r = await reset(g.groupId);
    expect(r.errors[0]).toMatchObject({ code: 'SCHEDULE_COMPLETED' });
    const vivos = await adminPrisma.appointment.count({
      where: { bridalGroupId: g.groupId, status: { not: 'cancelled' } },
    });
    expect(vivos).toBe(2);
  });

  it('profissional não refaz a agenda (sem bridal.write)', async () => {
    const g = await insertBridalGroupRow(w, { companions: 1, eventDate: eventDay });
    expect((await schedule({ groupId: g.groupId, items: eventItems(g) })).errors).toEqual([]);
    const res = await gqlAs(w, w.tokens.proA)(RESET, { groupId: g.groupId });
    expect(code(res)).toBe('ACCESS_DENIED');
    const vivos = await adminPrisma.appointment.count({
      where: { bridalGroupId: g.groupId, status: { not: 'cancelled' } },
    });
    expect(vivos).toBe(2);
  });
});
