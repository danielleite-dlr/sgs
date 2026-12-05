import { adminPrisma } from './setup';
import {
  createPhase4World,
  destroyPhase4World,
  gqlAs,
  insertBridalGroupRow,
  insertContractRow,
  type Phase4World,
} from './helpers/phase4-fixtures';
import { deletePhase3Rows } from './helpers/phase3-cleanup';
import { deletePhase4Rows } from './helpers/phase4-cleanup';
import { clearOrgOverrides, setOrgModulesOff } from './helpers/phase13-fixtures';
import { ADD_ITEM, ADD_PAY, CLOSE, OPEN, REOPEN } from './helpers/phase3-comanda-flow';

// Fase 13 (D-21, D-03): ficha, histórico e comanda sem partes de módulos desligados;
// nada é apagado e religar devolve tudo.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const PREFIX = 'p13fi';
const ORG_FILTER = `SELECT id FROM organizations WHERE legal_name LIKE '${PREFIX}-%'`;

const OVERVIEW = `query($id: UUID!) {
  clientOverview(clientId: $id) {
    bridalGroups { id }
    contracts { id }
    upcomingAppointments { id kind comandaId bridalGroupId }
    openComandas { id }
    stats { completedCount totalSpent creditBalance }
  }
}`;
const HISTORY = `query($id: UUID!, $f: ClientHistoryFilters) {
  clientHistory(clientId: $id, filters: $f) { id kind description }
}`;
const ADD_PACKAGE = `mutation($i: AddComandaPackageInput!) {
  addComandaPackage(input: $i) { comanda { id } errors { code message field } }
}`;
const LINK = `mutation($c: UUID!, $i: UUID!) {
  linkComandaItemToContract(comandaId: $c, itemId: $i) { comanda { id } errors { code message field } }
}`;
const COMANDA = `query($id: UUID!) { comanda(id: $id) { id clientCreditBalance } }`;

type Overview = {
  bridalGroups: { id: string }[];
  contracts: { id: string }[];
  upcomingAppointments: {
    id: string;
    kind: string;
    comandaId: string | null;
    bridalGroupId: string | null;
  }[];
  openComandas: { id: string }[];
  stats: { completedCount: number; totalSpent: string; creditBalance: string };
};
type HistoryRow = { id: string; kind: string; description: string };
type Payload = {
  comanda: { id: string; status?: string; clientCreditBalance?: string } | null;
  errors: { code: string; message: string; field: string | null }[];
};

describe('13 — ficha, histórico e comanda por módulo', () => {
  let w: Phase4World;
  let seq = 0;

  beforeAll(async () => {
    w = await createPhase4World(PREFIX);
  });
  afterAll(async () => {
    await clearOrgOverrides(w.orgId);
    await destroyPhase4World(w);
  });
  afterEach(async () => {
    await clearOrgOverrides(w.orgId);
    await deletePhase3Rows(ORG_FILTER);
    await deletePhase4Rows(ORG_FILTER);
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM appointments WHERE organization_id IN (${ORG_FILTER})`,
    );
  });

  const adm = () => gqlAs(w, w.tokens.admin);

  function mkAppt(clientId: string, startOffsetMs: number, extra: Record<string, unknown> = {}) {
    const start = Date.now() + startOffsetMs + ++seq * 3 * HOUR;
    return adminPrisma.appointment.create({
      data: {
        organizationId: w.orgId,
        professionalId: w.members.proA,
        clientId,
        serviceId: w.serviceId,
        startsAt: new Date(start),
        endsAt: new Date(start + HOUR),
        status: 'scheduled',
        ...extra,
      } as never,
    });
  }

  function mkComanda(clientId: string, status: 'open' | 'closed', total: string) {
    return adminPrisma.comanda.create({
      data: {
        organizationId: w.orgId,
        code: `P13F-${Date.now() % 100000}-${++seq}`,
        clientId,
        status,
        total,
        ...(status === 'closed' ? { closedAt: new Date(Date.now() - 2 * DAY) } : {}),
      } as never,
    });
  }

  function mkItem(comandaId: string, kind: 'service' | 'product', total: string) {
    return adminPrisma.comandaItem.create({
      data: {
        organizationId: w.orgId,
        comandaId,
        kind,
        ...(kind === 'service' ? { serviceId: w.serviceId } : { productId: w.productId }),
        professionalId: w.members.proA,
        nameSnapshot: kind === 'service' ? 'Escova' : 'Shampoo',
        quantity: 1,
        listUnitPrice: total,
        unitPrice: total,
        total,
      } as never,
    });
  }

  /** Noiva com grupo, contrato pago em parte, teste futuro, evento passado, comandas e crédito. */
  async function scenario() {
    const eventDate = new Date(Date.now() + 10 * DAY).toISOString().slice(0, 10);
    const g = await insertBridalGroupRow(w, { eventDate, companions: 0 });
    const c = await insertContractRow(w, {
      groupId: g.groupId,
      brideClientId: g.brideClientId,
      totalAmount: '8000.00',
      depositAmount: '2400.00',
      status: 'active',
      installments: [{ seq: 1, amount: '2400.00', dueDate: '2030-01-01' }],
    });
    await adminPrisma.contractPayment.create({
      data: {
        organizationId: w.orgId,
        contractId: c.contractId,
        kind: 'payment',
        method: 'pix',
        amount: '1000.00',
      },
    });
    const trial = await mkAppt(g.brideClientId, DAY, {
      bridalGroupId: g.groupId,
      contractId: c.contractId,
      purpose: 'trial',
    });
    await mkAppt(g.brideClientId, -5 * DAY, {
      status: 'completed',
      bridalGroupId: g.groupId,
      purpose: 'event',
    });
    const closed = await mkComanda(g.brideClientId, 'closed', '150.00');
    await mkItem(closed.id, 'service', '120.00');
    await mkItem(closed.id, 'product', '30.00');
    const open = await mkComanda(g.brideClientId, 'open', '80.00');
    await mkItem(open.id, 'service', '80.00');
    const upcoming = await mkAppt(g.brideClientId, 2 * DAY);
    await adminPrisma.appointment.update({
      where: { id: upcoming.id },
      data: { comandaId: open.id },
    });
    await adminPrisma.clientCreditMovement.create({
      data: {
        organizationId: w.orgId,
        clientId: g.brideClientId,
        amount: '50.00',
        kind: 'deposit',
      },
    });
    return { clientId: g.brideClientId, groupId: g.groupId, trialId: trial.id, upcomingId: upcoming.id };
  }

  const overview = async (clientId: string): Promise<Overview> => {
    const r = await adm()(OVERVIEW, { id: clientId });
    expect(r.errors).toBeUndefined();
    return r.data.clientOverview as Overview;
  };
  const history = async (clientId: string, f?: Record<string, unknown>): Promise<HistoryRow[]> => {
    const r = await adm()(HISTORY, { id: clientId, f });
    expect(r.errors).toBeUndefined();
    return r.data.clientHistory as HistoryRow[];
  };

  describe('ficha', () => {
    it('todos ligados: grupos, contratos, comandas abertas, gasto e crédito', async () => {
      const s = await scenario();
      const o = await overview(s.clientId);
      expect(o.bridalGroups).toHaveLength(1);
      expect(o.contracts).toHaveLength(1);
      expect(o.openComandas).toHaveLength(1);
      expect(o.stats).toMatchObject({
        completedCount: 1,
        totalSpent: '150.00',
        creditBalance: '50.00',
      });
      const trial = o.upcomingAppointments.find((a) => a.id === s.trialId);
      expect(trial).toMatchObject({ kind: 'trial', bridalGroupId: s.groupId });
      const kinds = (await history(s.clientId)).map((r) => r.kind);
      expect(kinds).toEqual(expect.arrayContaining(['comanda', 'contract_payment', 'appointment']));
    });

    it('Eventos desligado: sem grupos, sem contratos (dependência) e sem noiva nos próximos', async () => {
      const s = await scenario();
      await setOrgModulesOff(w.orgId, ['eventos']);
      const o = await overview(s.clientId);
      expect(o.bridalGroups).toEqual([]);
      expect(o.contracts).toEqual([]);
      for (const a of o.upcomingAppointments) {
        expect(a.bridalGroupId).toBeNull();
        expect(a.kind).toBe('normal');
      }
      const appts = (await history(s.clientId)).filter((r) => r.kind === 'appointment');
      expect(appts.length).toBeGreaterThan(0);
      for (const r of appts) {
        expect(r.description).not.toContain('Teste: ');
        expect(r.description).not.toContain('Dia do evento: ');
      }
    });

    it('Contratos desligado (Eventos ligado): sem contratos e sem pagamento de contrato no histórico', async () => {
      const s = await scenario();
      await setOrgModulesOff(w.orgId, ['contratos']);
      const o = await overview(s.clientId);
      expect(o.contracts).toEqual([]);
      expect(o.bridalGroups).toHaveLength(1);
      const kinds = (await history(s.clientId)).map((r) => r.kind);
      expect(kinds).not.toContain('contract_payment');
    });

    it('Comanda desligada: sem comandas abertas, gasto zero, próximos sem comanda; histórico sem comanda e produto', async () => {
      const s = await scenario();
      await setOrgModulesOff(w.orgId, ['comanda']);
      const o = await overview(s.clientId);
      expect(o.openComandas).toEqual([]);
      expect(o.stats.totalSpent).toBe('0.00');
      expect(o.stats.completedCount).toBe(1);
      expect(o.upcomingAppointments.find((a) => a.id === s.upcomingId)?.comandaId).toBeNull();

      const kinds = (await history(s.clientId)).map((r) => r.kind);
      expect(kinds).not.toContain('comanda');
      expect(kinds).not.toContain('product');
      expect(await history(s.clientId, { kind: 'comanda' })).toEqual([]);
      expect(await history(s.clientId, { kind: 'product' })).toEqual([]);
    });

    it('Produtos desligado: histórico de produto vazio', async () => {
      const s = await scenario();
      expect(await history(s.clientId, { kind: 'product' })).toHaveLength(1);
      await setOrgModulesOff(w.orgId, ['produtos']);
      expect(await history(s.clientId, { kind: 'product' })).toEqual([]);
    });

    it('Financeiro desligado: saldo de crédito zero', async () => {
      const s = await scenario();
      await setOrgModulesOff(w.orgId, ['financeiro']);
      const o = await overview(s.clientId);
      expect(o.stats.creditBalance).toBe('0.00');
    });

    it('religar tudo devolve a ficha e o histórico como estavam (D-03)', async () => {
      const s = await scenario();
      const before = await overview(s.clientId);
      const beforeHistory = await history(s.clientId);
      await setOrgModulesOff(w.orgId, ['comanda', 'financeiro', 'eventos', 'produtos']);
      await overview(s.clientId);
      await clearOrgOverrides(w.orgId);
      expect(await overview(s.clientId)).toEqual(before);
      expect(await history(s.clientId)).toEqual(beforeHistory);
    });
  });

  describe('comanda', () => {
    async function openComanda(): Promise<string> {
      const r = (await adm()(OPEN, { i: { clientId: w.clientId } })).data
        .openWalkInComanda as Payload;
      expect(r.errors).toEqual([]);
      return r.comanda!.id;
    }
    const addItem = async (comandaId: string, extra: Record<string, unknown>) =>
      (
        await adm()(ADD_ITEM, {
          i: { comandaId, professionalId: w.members.proA, quantity: 1, ...extra },
        })
      ).data.addComandaItem as Payload;
    const pay = async (comandaId: string, method: string, amount: string) =>
      (await adm()(ADD_PAY, { i: { comandaId, method, amount } })).data
        .addComandaPayment as Payload;

    it('Produtos desligado recusa item de produto e aceita serviço', async () => {
      const id = await openComanda();
      await setOrgModulesOff(w.orgId, ['produtos']);
      const prod = await addItem(id, { kind: 'product', productId: w.productId });
      expect(prod.errors[0]).toEqual({
        code: 'MODULE_DISABLED',
        message: 'Produtos e estoque está desligado para a empresa.',
        field: 'productId',
      });
      const svc = await addItem(id, { kind: 'service', serviceId: w.serviceId });
      expect(svc.errors).toEqual([]);
    });

    it('Pacotes desligado recusa pacote na comanda', async () => {
      const id = await openComanda();
      await setOrgModulesOff(w.orgId, ['pacotes']);
      const r = (
        await adm()(ADD_PACKAGE, {
          i: { comandaId: id, packageId: w.bridalPackageId, assignments: [] },
        })
      ).data.addComandaPackage as Payload;
      expect(r.errors[0]).toMatchObject({
        code: 'MODULE_DISABLED',
        message: 'Pacotes está desligado para a empresa.',
      });
    });

    it('Contratos desligado recusa vínculo de item ao contrato', async () => {
      const id = await openComanda();
      const svc = await addItem(id, { kind: 'service', serviceId: w.serviceId });
      expect(svc.errors).toEqual([]);
      const item = await adminPrisma.comandaItem.findFirstOrThrow({ where: { comandaId: id } });
      await setOrgModulesOff(w.orgId, ['contratos']);
      const r = (await adm()(LINK, { c: id, i: item.id })).data
        .linkComandaItemToContract as Payload;
      expect(r.errors[0]).toMatchObject({
        code: 'MODULE_DISABLED',
        message: 'Contratos está desligado para a empresa.',
      });
    });

    it('Financeiro desligado recusa pagamento com crédito, aceita dinheiro e zera o saldo mostrado', async () => {
      await adminPrisma.clientCreditMovement.create({
        data: { organizationId: w.orgId, clientId: w.clientId, amount: '50.00', kind: 'deposit' },
      });
      const id = await openComanda();
      await addItem(id, { kind: 'service', serviceId: w.serviceId });
      await setOrgModulesOff(w.orgId, ['financeiro']);
      const credit = await pay(id, 'client_credit', '10.00');
      expect(credit.errors[0]).toEqual({
        code: 'MODULE_DISABLED',
        message: 'Crédito de cliente não está disponível.',
        field: 'method',
      });
      const cash = await pay(id, 'cash', '10.00');
      expect(cash.errors).toEqual([]);
      const view = await adm()(COMANDA, { id });
      expect(view.data.comanda.clientCreditBalance).toBe('0.00');
    });

    it('crédito lançado antes de desligar Financeiro: fechar grava o movimento e reabrir funciona (livro íntegro)', async () => {
      await adminPrisma.clientCreditMovement.create({
        data: { organizationId: w.orgId, clientId: w.clientId, amount: '200.00', kind: 'deposit' },
      });
      const id = await openComanda();
      await addItem(id, { kind: 'service', serviceId: w.serviceId });
      const total = await adminPrisma.comanda.findUniqueOrThrow({ where: { id } });
      const paid = await pay(id, 'client_credit', total.total.toFixed(2));
      expect(paid.errors).toEqual([]);

      await setOrgModulesOff(w.orgId, ['financeiro']);
      const closed = (await adm()(CLOSE, { id })).data.closeComanda as Payload;
      expect(closed.errors).toEqual([]);
      const consumed = await adminPrisma.clientCreditMovement.count({
        where: { organizationId: w.orgId, clientId: w.clientId, comandaId: id },
      });
      expect(consumed).toBeGreaterThanOrEqual(1);

      const reopened = (await adm()(REOPEN, { i: { id, reason: 'Teste fase 13' } })).data
        .reopenComanda as Payload;
      expect(reopened.errors).toEqual([]);
    });
  });
});
