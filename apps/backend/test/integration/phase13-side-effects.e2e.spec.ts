import { adminPrisma } from './setup';
import { deletePhase4Rows } from './helpers/phase4-cleanup';
import {
  COMPLETE_CLIENT,
  insertBridalGroupRow,
  insertContractRow,
} from './helpers/phase4-fixtures';
import {
  createPhase9World,
  destroyPhase9World,
  gqlAs,
  insertDealRow,
  insertLeadRow,
  type Phase9World,
} from './helpers/phase9-fixtures';
import { clearOrgOverrides, setOrgModulesOff } from './helpers/phase13-fixtures';
import { CommercialRemindersService } from '../../src/commercial/commercial-reminders.service';
import { ContractAlertsService } from '../../src/contracts/alerts/contract-alerts.service';
import { PushEventsService } from '../../src/push/push-events.service';

// Fase 13 — efeitos fora do guard: jobs, sino e ganho de negócio respeitam os
// módulos sem perder estado (D-03, D-22).

type Gql = (q: string, v?: Record<string, unknown>) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const NOW = new Date('2030-06-10T15:00:00.000Z'); // 12:00 em São Paulo
const NOTIFS = `query { notifications(unreadOnly: true) { id kind } }`;
const COUNT = `query { unreadNotificationCount }`;
const WIN = `mutation($i: WinCommercialDealInput!) {
  winCommercialDeal(input: $i) { contractId clientId errors { code field } }
}`;
const MODAL = {
  cpf: COMPLETE_CLIENT.cpf,
  rg: COMPLETE_CLIENT.rg,
  postalCode: COMPLETE_CLIENT.postalCode,
  address: COMPLETE_CLIENT.address,
  phone2: COMPLETE_CLIENT.phone2,
};

describe('13 — jobs, sino e ganho com módulo desligado', () => {
  let w: Phase9World;
  let asAdmin: Gql;
  let asManager: Gql;
  const orgFilter = () => `SELECT id FROM organizations WHERE legal_name LIKE '${w.prefix}-%'`;

  beforeAll(async () => {
    w = await createPhase9World('p13side');
    asAdmin = gqlAs(w, w.tokens.admin);
    asManager = gqlAs(w, w.tokens.manager);
  }, 120_000);

  async function cleanRows() {
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM notifications WHERE organization_id = '${w.orgId}'::uuid`,
    );
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM commercial_reminders WHERE organization_id = '${w.orgId}'::uuid`,
    );
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM contract_alert_runs WHERE organization_id = '${w.orgId}'::uuid`,
    );
  }

  afterEach(async () => {
    jest.restoreAllMocks();
    await clearOrgOverrides(w.orgId);
    await cleanRows();
  });
  afterAll(async () => {
    await clearOrgOverrides(w.orgId);
    await cleanRows();
    await deletePhase4Rows(orgFilter());
    await destroyPhase9World(w);
  });

  describe('lembretes do Comercial', () => {
    it('Comercial desligado: o tick não reivindica nem dispara; religar dispara', async () => {
      const r = await adminPrisma.commercialReminder.create({
        data: {
          organizationId: w.orgId,
          title: 'Ligar p/ noiva',
          dueAt: new Date(Date.now() - 60_000),
        },
      });
      const svc = w.app.get(CommercialRemindersService);
      const enqueue = jest.spyOn(w.app.get(PushEventsService), 'enqueue').mockImplementation();
      const mine = () =>
        enqueue.mock.calls
          .map((c) => c[0])
          .filter((j) => j.kind === 'commercial.reminder' && j.orgId === w.orgId);

      await setOrgModulesOff(w.orgId, ['comercial']);
      await svc.tick(new Date());
      expect(mine()).toEqual([]);
      const kept = await adminPrisma.commercialReminder.findUniqueOrThrow({ where: { id: r.id } });
      expect(kept.notifiedAt).toBeNull();

      await clearOrgOverrides(w.orgId);
      await svc.tick(new Date());
      expect(mine().map((j) => (j as { reminderId: string }).reminderId)).toEqual([r.id]);
      const claimed = await adminPrisma.commercialReminder.findUniqueOrThrow({
        where: { id: r.id },
      });
      expect(claimed.notifiedAt).not.toBeNull();
    });
  });

  describe('alertas de contrato', () => {
    async function overdueContract() {
      const g = await insertBridalGroupRow(w, { eventDate: '2030-08-01' });
      const c = await insertContractRow(w, {
        groupId: g.groupId,
        brideClientId: g.brideClientId,
        totalAmount: '8000.00',
        depositAmount: '2400.00',
        status: 'active',
        balanceDueDate: '2030-06-01',
      });
      await adminPrisma.contract.update({
        where: { id: c.contractId },
        data: {
          acceptedAt: new Date('2030-05-02T12:00:00.000Z'),
          createdAt: new Date('2030-05-01T12:00:00.000Z'),
        },
      });
      return c.contractId;
    }

    afterEach(async () => {
      await adminPrisma.$executeRawUnsafe(
        `DELETE FROM appointments WHERE organization_id = '${w.orgId}'::uuid AND bridal_group_id IS NOT NULL`,
      );
      await deletePhase4Rows(orgFilter());
    });

    it('Contratos desligado: runForOrg não cria nem resolve notificações; religar cria', async () => {
      const contractId = await overdueContract();
      const old = await adminPrisma.notification.create({
        data: {
          organizationId: w.orgId,
          memberId: w.members.manager,
          kind: 'contract_balance_overdue',
          payload: { dedupeKey: 'antigo', contractId },
        },
      });
      const svc = w.app.get(ContractAlertsService);

      await setOrgModulesOff(w.orgId, ['contratos']);
      const off = await svc.runForOrg(w.orgId, NOW, { force: true });
      expect(off).toMatchObject({ ran: false, created: 0, resolved: 0 });
      const rows = await adminPrisma.notification.findMany({
        where: { organizationId: w.orgId, kind: { startsWith: 'contract_' } },
      });
      expect(rows.map((n) => n.id)).toEqual([old.id]);
      expect(rows[0].readAt).toBeNull();

      await clearOrgOverrides(w.orgId);
      const on = await svc.runForOrg(w.orgId, NOW, { force: true });
      expect(on.ran).toBe(true);
      expect(on.created).toBeGreaterThan(0);
    });
  });

  describe('sino de notificações', () => {
    const kindsOf = async (g: Gql) => {
      const res = await g(NOTIFS);
      expect(res.errors).toBeUndefined();
      return res.data.notifications.map((n: { kind: string }) => n.kind) as string[];
    };
    const countOf = async (g: Gql) => (await g(COUNT)).data.unreadNotificationCount as number;

    it('Contratos/Produtos desligados escondem alertas antigos e estoque baixo; religar mostra', async () => {
      await adminPrisma.notification.create({
        data: {
          organizationId: w.orgId,
          memberId: w.members.admin,
          kind: 'contract_balance_overdue',
          payload: { dedupeKey: 'sino' },
        },
      });
      await adminPrisma.notification.create({
        data: {
          organizationId: w.orgId,
          memberId: null,
          kind: 'stock_low',
          payload: { productId: w.productId, productName: 'x', currentStock: 1, minStockLevel: 2 },
        },
      });
      expect(await kindsOf(asAdmin)).toEqual(
        expect.arrayContaining(['contract_balance_overdue', 'stock_low']),
      );
      expect(await countOf(asAdmin)).toBe(2);

      await setOrgModulesOff(w.orgId, ['contratos']);
      expect(await kindsOf(asAdmin)).not.toContain('contract_balance_overdue');
      expect(await countOf(asAdmin)).toBe(1);

      await clearOrgOverrides(w.orgId);
      await setOrgModulesOff(w.orgId, ['produtos']);
      expect(await kindsOf(asAdmin)).not.toContain('stock_low');
      expect(await countOf(asAdmin)).toBe(1);

      await clearOrgOverrides(w.orgId);
      expect(await countOf(asAdmin)).toBe(2);
    });
  });

  describe('ganho de negócio sem Contratos (D-22)', () => {
    const counts = async () => ({
      groups: await adminPrisma.bridalGroup.count({ where: { organizationId: w.orgId } }),
      contracts: await adminPrisma.contract.count({ where: { organizationId: w.orgId } }),
      payments: await adminPrisma.contractPayment.count({ where: { organizationId: w.orgId } }),
    });

    async function bareDeal(kind: 'noiva' | 'debutante' = 'debutante') {
      const leadId = await insertLeadRow(w, { fullName: 'Lead Sem Contrato', clientId: null });
      const dealId = await insertDealRow(w, { leadId, kind, packageId: null });
      return { leadId, dealId };
    }

    it.each([['contratos'], ['eventos']])(
      'com %s desligado, ganha só cadastrando a cliente (sem pacote, data, beneficiária ou sinal)',
      async (off) => {
        await setOrgModulesOff(w.orgId, [off]);
        const { dealId } = await bareDeal();
        const before = await counts();
        const res = await asManager(WIN, {
          i: {
            dealId,
            client: MODAL,
            depositPaid: true,
            depositLines: [{ method: 'pix', amount: '150.00' }],
          },
        });
        const p = res.data.winCommercialDeal;
        expect(p.errors).toEqual([]);
        expect(p.contractId).toBeNull();
        expect(p.clientId).toBeTruthy();
        expect(await counts()).toEqual(before);

        const deal = await adminPrisma.commercialDeal.findUniqueOrThrow({
          where: { id: dealId },
          include: { stage: true },
        });
        expect(deal.status).toBe('won');
        expect(deal.stage.kind).toBe('won');
        expect(deal.wonClientId).toBe(p.clientId);
        expect(deal.wonContractId).toBeNull();
        const note = await adminPrisma.commercialInteraction.findFirst({
          where: { dealId, notes: 'Negócio ganho: cliente cadastrada.' },
        });
        expect(note).not.toBeNull();
      },
    );

    it('com todos os módulos ligados, ganho continua exigindo pacote (regressão)', async () => {
      const { dealId } = await bareDeal('noiva');
      const res = await asManager(WIN, { i: { dealId, client: MODAL, depositPaid: false } });
      expect(res.data.winCommercialDeal.errors[0].code).toBe('PACKAGE_REQUIRED');
      expect(res.data.winCommercialDeal.contractId).toBeNull();
    });
  });
});
