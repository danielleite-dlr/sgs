import { adminPrisma } from './setup';
import {
  createPhase3World,
  destroyPhase3World,
  gqlAs,
  type Phase3World,
} from './helpers/phase3-fixtures';
import { deletePhase3Rows } from './helpers/phase3-cleanup';

// quick 261217-dat: mudar o DIA de um atendimento já agendado, pela tela.

const VISIT = `mutation($i: CreateVisitInput!) {
  createVisit(input: $i) { comandaId appointments { id startsAt } errors { code message field } }
}`;
const CHANGE_DATE = `mutation($i: ChangeAppointmentDateInput!) {
  changeAppointmentDate(input: $i) { appointment { id startsAt endsAt } errors { code message field } }
}`;

const TZ = 'America/Sao_Paulo';
function localDay(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
}
/** Dia local + hora local (a org está em -03:00, sem horário de verão). */
function at(day: string, hh: number, mm = 0): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${day}T${p(hh + 3)}:${p(mm)}:00.000Z`;
}
const dayOf = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso));
const hourOf = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(
    new Date(iso),
  );

describe('quick 261217-dat - mudar a data do atendimento', () => {
  let w: Phase3World;
  const sexta = localDay(80);
  const sabado = localDay(81);

  beforeAll(async () => {
    w = await createPhase3World('q17dat');
  });
  afterAll(async () => {
    await destroyPhase3World(w);
  });
  afterEach(async () => {
    await deletePhase3Rows(`SELECT id FROM organizations WHERE legal_name LIKE 'q17dat-%'`);
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM appointments WHERE organization_id = '${w.orgId}'::uuid`,
    );
  });

  const att = () => gqlAs(w, w.tokens.attendant);

  /** Visita de dois serviços no mesmo dia: uma comanda, dois atendimentos. */
  const visitaDupla = async (dia: string) => {
    const r = await att()(VISIT, {
      i: {
        clientId: w.clientId,
        items: [
          {
            serviceId: w.serviceId,
            professionalId: w.members.proA,
            startsAt: at(dia, 11),
            endsAt: at(dia, 12),
          },
          {
            serviceId: w.serviceBId,
            professionalId: w.members.proB,
            startsAt: at(dia, 12),
            endsAt: at(dia, 13),
          },
        ],
      },
    });
    const p = r.data.createVisit;
    expect(p.errors).toEqual([]);
    return p as { comandaId: string; appointments: { id: string; startsAt: string }[] };
  };

  const changeDate = async (id: string, date: string, wholeVisit?: boolean) =>
    (
      await att()(CHANGE_DATE, {
        i: { id, date, ...(wholeVisit === undefined ? {} : { wholeVisit }) },
      })
    ).data.changeAppointmentDate;

  it('padrão: a visita inteira muda de dia, mesma comanda e mesmas horas', async () => {
    const v = await visitaDupla(sexta);
    const r = await changeDate(v.appointments[0].id, sabado);
    expect(r.errors).toEqual([]);
    expect(dayOf(r.appointment.startsAt)).toBe(sabado);
    expect(hourOf(r.appointment.startsAt)).toBe('11');

    const todos = await adminPrisma.appointment.findMany({
      where: { comandaId: v.comandaId },
      orderBy: { startsAt: 'asc' },
    });
    expect(todos).toHaveLength(2);
    for (const a of todos) expect(dayOf(a.startsAt.toISOString())).toBe(sabado);
    expect(hourOf(todos[1].startsAt.toISOString())).toBe('12');
    // A comanda viajou junto: nenhuma comanda nova.
    expect(
      await adminPrisma.comanda.count({ where: { organizationId: w.orgId, clientId: w.clientId } }),
    ).toBe(1);
  });

  it('wholeVisit: false separa o atendimento numa comanda do dia novo', async () => {
    const v = await visitaDupla(sexta);
    const r = await changeDate(v.appointments[0].id, sabado, false);
    expect(r.errors).toEqual([]);

    const movido = await adminPrisma.appointment.findUniqueOrThrow({
      where: { id: v.appointments[0].id },
    });
    const ficou = await adminPrisma.appointment.findUniqueOrThrow({
      where: { id: v.appointments[1].id },
    });
    expect(dayOf(movido.startsAt.toISOString())).toBe(sabado);
    expect(dayOf(ficou.startsAt.toISOString())).toBe(sexta);
    expect(movido.comandaId).not.toBe(v.comandaId);
    expect(ficou.comandaId).toBe(v.comandaId);

    // Cada comanda ficou com o seu item e o total refeito.
    const origem = await adminPrisma.comandaItem.findMany({ where: { comandaId: v.comandaId } });
    const destino = await adminPrisma.comandaItem.findMany({
      where: { comandaId: movido.comandaId as string },
    });
    expect(origem).toHaveLength(1);
    expect(destino).toHaveLength(1);
    const c1 = await adminPrisma.comanda.findUniqueOrThrow({ where: { id: v.comandaId } });
    expect(Number(c1.total)).toBe(Number(origem[0].total));
  });

  it('wholeVisit: false entra na comanda que a cliente já tem no dia de destino', async () => {
    const sabadoVisita = await att()(VISIT, {
      i: {
        clientId: w.clientId,
        items: [
          {
            serviceId: w.serviceId,
            professionalId: w.members.proA,
            startsAt: at(sabado, 16),
            endsAt: at(sabado, 17),
          },
        ],
      },
    });
    const comandaSabado = sabadoVisita.data.createVisit.comandaId as string;
    const v = await visitaDupla(sexta);

    const r = await changeDate(v.appointments[1].id, sabado, false);
    expect(r.errors).toEqual([]);
    const movido = await adminPrisma.appointment.findUniqueOrThrow({
      where: { id: v.appointments[1].id },
    });
    expect(movido.comandaId).toBe(comandaSabado);
    expect(
      await adminPrisma.comanda.count({ where: { organizationId: w.orgId, clientId: w.clientId } }),
    ).toBe(2);
  });

  it('comanda com pagamento não se divide', async () => {
    const v = await visitaDupla(sexta);
    await adminPrisma.comandaPayment.create({
      data: {
        organizationId: w.orgId,
        comandaId: v.comandaId,
        method: 'cash',
        amount: '10.00',
        memberId: w.members.attendant,
      },
    });
    const r = await changeDate(v.appointments[0].id, sabado, false);
    expect(r.errors[0].code).toBe('COMANDA_HAS_PAYMENTS');
    const intacto = await adminPrisma.appointment.findUniqueOrThrow({
      where: { id: v.appointments[0].id },
    });
    expect(dayOf(intacto.startsAt.toISOString())).toBe(sexta);
  });

  it('comanda fechada pede reabertura antes', async () => {
    const v = await visitaDupla(sexta);
    await adminPrisma.$executeRawUnsafe(
      `UPDATE comandas SET status = 'closed', closed_at = now() WHERE id = '${v.comandaId}'::uuid`,
    );
    const r = await changeDate(v.appointments[0].id, sabado, false);
    expect(r.errors[0].code).toBe('COMANDA_CLOSED');
  });

  it('data inválida e dia ocupado no destino', async () => {
    const v = await visitaDupla(sexta);
    expect((await changeDate(v.appointments[0].id, '2030-02-31')).errors[0].code).toBe(
      'INVALID_DATE',
    );
    expect((await changeDate(v.appointments[0].id, '11/12/2030')).errors[0].code).toBe(
      'INVALID_DATE',
    );

    // Mesma profissional já ocupada às 11h do sábado.
    await adminPrisma.appointment.create({
      data: {
        organizationId: w.orgId,
        professionalId: w.members.proA,
        clientId: w.clientId,
        serviceId: w.serviceId,
        startsAt: new Date(at(sabado, 11)),
        endsAt: new Date(at(sabado, 12)),
        status: 'scheduled',
      },
    });
    const r = await changeDate(v.appointments[0].id, sabado, false);
    expect(r.errors[0].code).toBe('SLOT_TAKEN');
    const intacto = await adminPrisma.appointment.findUniqueOrThrow({
      where: { id: v.appointments[0].id },
    });
    expect(dayOf(intacto.startsAt.toISOString())).toBe(sexta);
  });

  it('mesmo dia é inócuo e o log guarda de/para', async () => {
    const v = await visitaDupla(sexta);
    const igual = await changeDate(v.appointments[0].id, sexta);
    expect(igual.errors).toEqual([]);
    expect(dayOf(igual.appointment.startsAt)).toBe(sexta);

    await changeDate(v.appointments[0].id, sabado);
    const logs = await adminPrisma.auditLog.findMany({
      where: { organizationId: w.orgId, action: 'appointment.date' },
    });
    expect(logs).toHaveLength(2);
    const meta = logs[0].metadata as Record<string, unknown>;
    expect(dayOf(String(meta.de))).toBe(sexta);
    expect(dayOf(String(meta.para))).toBe(sabado);
    expect(meta.junto).toBe(true);
  });
});
