import { adminPrisma } from './setup';
import {
  createPhase10World,
  destroyPhase10World,
  gqlAs,
  type Phase10World,
} from './helpers/phase10-fixtures';
import { insertBridalGroupRow } from './helpers/phase4-fixtures';
import { deletePhase4Rows } from './helpers/phase4-cleanup';
import { deletePhase3Rows } from './helpers/phase3-cleanup';
import { clearOrgOverrides, setOrgModulesOff } from './helpers/phase13-fixtures';
import { AppointmentsService } from '../../src/appointments/appointments.service';

// Fase 13 (D-20): a agenda (Núcleo) funciona sem Comanda e caixa, Pacotes e Eventos,
// sem vazar dados desses módulos; os dados antigos voltam ao religar (D-03).

const CREATE_VISIT = `mutation($i: CreateVisitInput!) {
  createVisit(input: $i) {
    comandaId
    appointments { id comandaId comandaCode depositAmount bridalGroupId bridalGroupName }
    errors { code message field }
  }
}`;
const SET_STATUS = `mutation($i: UpdateAppointmentStatusInput!) {
  updateAppointmentStatus(input: $i) {
    appointment { id status }
    errors { code message field }
  }
}`;
const LIST = `query($s: DateTime!, $e: DateTime!) {
  appointments(startsAt: $s, endsAt: $e) {
    id comandaId comandaCode comandaStatus depositAmount bridalGroupId bridalGroupName
  }
}`;
const OVERVIEW = `query($c: UUID!) {
  clientOverview(clientId: $c) { stats { completedCount totalSpent } }
}`;

type Appt = {
  id: string;
  comandaId: string | null;
  comandaCode: string | null;
  comandaStatus?: string | null;
  depositAmount: string;
  bridalGroupId: string | null;
  bridalGroupName: string | null;
};
type VisitRes = {
  data: {
    createVisit: {
      comandaId: string | null;
      appointments: Appt[];
      errors: { code: string; message: string; field: string | null }[];
    };
  };
};

function localDay(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);
}

function at(day: string, hh: number, mm = 0): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${day}T${p(hh + 3)}:${p(mm)}:00.000Z`;
}

describe('13 — agenda sem módulos desligados', () => {
  let w: Phase10World;
  const orgFilter = `SELECT id FROM organizations WHERE legal_name LIKE 'p13ca-%'`;
  const day = localDay(40);

  beforeAll(async () => {
    w = await createPhase10World('p13ca');
  });
  afterAll(async () => {
    await clearOrgOverrides(w.orgId);
    await destroyPhase10World(w);
  });
  afterEach(async () => {
    await clearOrgOverrides(w.orgId);
    await deletePhase4Rows(orgFilter);
    await deletePhase3Rows(orgFilter);
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM appointments WHERE organization_id = '${w.orgId}'::uuid`,
    );
  });

  const item = (hh: number) => ({
    serviceId: w.serviceId,
    professionalId: w.members.proA,
    startsAt: at(day, hh),
    endsAt: at(day, hh + 1),
  });

  const visit = async (input: Record<string, unknown>, token = w.tokens.admin) =>
    ((await gqlAs(w, token)(CREATE_VISIT, { i: { clientId: w.clientId, ...input } })) as VisitRes)
      .data.createVisit;

  const list = async (): Promise<Appt[]> => {
    const r = (await gqlAs(w, w.tokens.admin)(LIST, { s: at(day, 0), e: at(day, 20) })) as {
      data: { appointments: Appt[] };
    };
    return r.data.appointments;
  };

  it('Comanda desligada: visita simples marca o horário sem abrir comanda', async () => {
    await setOrgModulesOff(w.orgId, ['comanda']);
    const r = await visit({ items: [item(9)] });
    expect(r.errors).toEqual([]);
    expect(r.comandaId).toBeNull();
    expect(r.appointments).toHaveLength(1);
    expect(r.appointments[0].comandaId).toBeNull();
    const comandas = await adminPrisma.comanda.count({ where: { clientId: w.clientId } });
    expect(comandas).toBe(0);
    const items = await adminPrisma.comandaItem.count({ where: { organizationId: w.orgId } });
    expect(items).toBe(0);
  });

  it('Comanda desligada: sinal, desconto e pacote são recusados e nada é gravado', async () => {
    await setOrgModulesOff(w.orgId, ['comanda']);
    const dep = await visit({ items: [item(9)], deposit: { amount: '30.00', method: 'pix' } });
    expect(dep.errors[0]).toMatchObject({ code: 'MODULE_DISABLED', field: 'deposit' });

    // O item "Conceder desconto" é do módulo Comanda: sem ele o serviço já recusa antes.
    const disc = await visit({
      items: [item(9)],
      discount: { type: 'percent', value: '10', reason: 'cliente fiel' },
    });
    expect(['DISCOUNT_FORBIDDEN', 'MODULE_DISABLED']).toContain(disc.errors[0]?.code);
    expect(disc.errors[0]?.field).toBe('discount');

    const pkg = await visit({ items: [item(9)], packageId: w.bridalPackageId });
    expect(pkg.errors[0]).toMatchObject({ code: 'MODULE_DISABLED', field: 'packageId' });

    const appts = await adminPrisma.appointment.count({ where: { organizationId: w.orgId } });
    expect(appts).toBe(0);
  });

  it('Pacotes desligado (Comanda ligada): packageId é recusado', async () => {
    await setOrgModulesOff(w.orgId, ['pacotes']);
    const r = await visit({ items: [item(9)], packageId: w.bridalPackageId });
    expect(r.errors[0]).toMatchObject({
      code: 'MODULE_DISABLED',
      field: 'packageId',
      message: 'Pacotes está desligado para a empresa.',
    });
  });

  it('Eventos desligado: visita de noiva recusada e sem auto-vínculo ao grupo', async () => {
    const g = await insertBridalGroupRow(w, { companions: 1, eventDate: day });
    await setOrgModulesOff(w.orgId, ['eventos']);

    const svc = w.app.get(AppointmentsService);
    const bridal = await svc.createVisit(w.orgId, w.members.admin, {
      clientId: g.brideClientId,
      items: [item(9)],
      bridal: { groupId: g.groupId, purpose: 'event' },
    });
    expect(bridal.errors[0]).toMatchObject({ code: 'MODULE_DISABLED', field: 'bridal' });

    const r = await visit({ clientId: g.companionClientIds[0], items: [item(10)] });
    expect(r.errors).toEqual([]);
    const a = await adminPrisma.appointment.findUniqueOrThrow({
      where: { id: r.appointments[0].id },
    });
    expect(a.bridalGroupId).toBeNull();
  });

  it('Comanda desligada: concluir atendimento só muda o status; ficha conta sem dinheiro', async () => {
    await setOrgModulesOff(w.orgId, ['comanda']);
    const r = await visit({ items: [item(9)] });
    const id = r.appointments[0].id;
    const done = (await gqlAs(w, w.tokens.admin)(SET_STATUS, {
      i: { id, status: 'completed' },
    })) as {
      data: { updateAppointmentStatus: { appointment: { status: string }; errors: unknown[] } };
    };
    expect(done.data.updateAppointmentStatus.errors).toEqual([]);
    expect(done.data.updateAppointmentStatus.appointment.status).toBe('completed');

    const ov = (await gqlAs(w, w.tokens.admin)(OVERVIEW, { c: w.clientId })) as {
      data: { clientOverview: { stats: { completedCount: number; totalSpent: string } } };
    };
    expect(ov.data.clientOverview.stats.completedCount).toBe(1);
    expect(ov.data.clientOverview.stats.totalSpent).toBe('0.00');
  });

  it('Comanda ligada: concluir pela agenda é recusado (fecha-se a comanda)', async () => {
    const r = await visit({ items: [item(9)] });
    const res = (await gqlAs(w, w.tokens.admin)(SET_STATUS, {
      i: { id: r.appointments[0].id, status: 'completed' },
    })) as { data: { updateAppointmentStatus: { errors: { code: string; message: string }[] } } };
    expect(res.data.updateAppointmentStatus.errors[0]).toMatchObject({
      code: 'INVALID_STATUS_TRANSITION',
      message: 'Para concluir o atendimento, feche a comanda.',
    });
  });

  it('Comanda desligada esconde comanda e sinal de agendamento antigo; religar devolve', async () => {
    const r = await visit({ items: [item(9)], deposit: { amount: '30.00', method: 'pix' } });
    expect(r.errors).toEqual([]);
    expect(r.comandaId).not.toBeNull();

    await setOrgModulesOff(w.orgId, ['comanda']);
    const hidden = (await list()).find((a) => a.id === r.appointments[0].id)!;
    expect(hidden).toMatchObject({
      comandaId: null,
      comandaCode: null,
      comandaStatus: null,
      depositAmount: '0.00',
    });

    await clearOrgOverrides(w.orgId);
    const back = (await list()).find((a) => a.id === r.appointments[0].id)!;
    expect(back.comandaId).toBe(r.comandaId);
    expect(back.comandaCode).not.toBeNull();
    expect(back.depositAmount).toBe('30.00');
  });

  it('Eventos desligado esconde o grupo de noiva de agendamento existente', async () => {
    const g = await insertBridalGroupRow(w, { companions: 1, eventDate: day });
    const r = await visit({ clientId: g.companionClientIds[0], items: [item(11)] });
    expect(r.appointments[0].bridalGroupId).toBe(g.groupId);

    await setOrgModulesOff(w.orgId, ['eventos']);
    const hidden = (await list()).find((a) => a.id === r.appointments[0].id)!;
    expect(hidden.bridalGroupId).toBeNull();
    expect(hidden.bridalGroupName).toBeNull();
  });

  it('com todos os módulos ligados a visita continua abrindo comanda', async () => {
    const r = await visit({ items: [item(9)] });
    expect(r.errors).toEqual([]);
    expect(r.comandaId).not.toBeNull();
    expect(r.appointments[0].comandaId).toBe(r.comandaId);
  });
});
