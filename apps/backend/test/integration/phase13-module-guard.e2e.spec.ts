import {
  createPhase10World,
  destroyPhase10World,
  gqlAs,
  type Phase10World,
} from './helpers/phase10-fixtures';
import {
  clearOrgOverrides,
  setOrgModulesOff,
} from './helpers/phase13-fixtures';

// Fase 13 — o guard recusa operações de módulo desligado para todos os papéis
// (inclusive ADMIN, D-04), na próxima chamada e com o mesmo token (D-19).

const LEADS = `query { commercialLeads { total } }`;
const PRODUCTS = `query { products { id } }`;
const SERVICES = `query { services { id } }`;
const COMANDAS = `query { comandas(from: "2026-11-01", to: "2026-12-01") { id } }`;
const COMMISSION_RECORDS = `query { commissionRecords(from: "2026-11-01", to: "2026-12-01") { __typename } }`;
const FORECAST = `query { cashForecast(from: "2026-11-01", to: "2026-12-01") { from } }`;
const CREDIT_BALANCES = `query { clientCreditBalances { clientId } }`;
const CONTRACTS = `query { contracts { id } }`;
const BRIDAL_GROUPS = `query { bridalGroups { id } }`;

type GqlErrors = { message: string; extensions?: Record<string, unknown> }[];
type GqlRes = { errors?: GqlErrors };

function expectModuleDisabled(res: GqlRes): void {
  const e = res.errors?.[0];
  expect(e?.extensions?.code).toBe('ACCESS_DENIED');
  expect(e?.extensions?.reason).toBe('MODULE_DISABLED');
}

function expectOk(res: GqlRes): void {
  expect(res.errors).toBeUndefined();
}

describe('13 — guard por módulo', () => {
  let w: Phase10World;

  beforeAll(async () => {
    w = await createPhase10World('p13g');
  });
  afterAll(async () => {
    await clearOrgOverrides(w.orgId);
    await destroyPhase10World(w);
  });
  afterEach(async () => {
    await clearOrgOverrides(w.orgId);
  });

  it('ADMIN: Comercial desligado recusa commercialLeads; religar libera com o mesmo token', async () => {
    const asAdmin = gqlAs(w, w.tokens.admin);
    expectOk(await asAdmin(LEADS));

    await setOrgModulesOff(w.orgId, ['comercial']);
    expectModuleDisabled(await asAdmin(LEADS));

    await clearOrgOverrides(w.orgId);
    expectOk(await asAdmin(LEADS));
  });

  it('Produtos desligado recusa products e mantém services', async () => {
    await setOrgModulesOff(w.orgId, ['produtos']);
    const asAdmin = gqlAs(w, w.tokens.admin);
    expectModuleDisabled(await asAdmin(PRODUCTS));
    expectOk(await asAdmin(SERVICES));
  });

  it('Comanda desligada recusa comandas e, por dependência, commissionRecords', async () => {
    await setOrgModulesOff(w.orgId, ['comanda']);
    const asAdmin = gqlAs(w, w.tokens.admin);
    expectModuleDisabled(await asAdmin(COMANDAS));
    expectModuleDisabled(await asAdmin(COMMISSION_RECORDS));
  });

  it('Financeiro desligado recusa cashForecast e clientCreditBalances', async () => {
    await setOrgModulesOff(w.orgId, ['financeiro']);
    const asAdmin = gqlAs(w, w.tokens.admin);
    expectModuleDisabled(await asAdmin(FORECAST));
    expectModuleDisabled(await asAdmin(CREDIT_BALANCES));
  });

  it('Contratos desligado (Eventos ligado) recusa contracts e mantém bridalGroups', async () => {
    await setOrgModulesOff(w.orgId, ['contratos']);
    const asAdmin = gqlAs(w, w.tokens.admin);
    expectModuleDisabled(await asAdmin(CONTRACTS));
    expectOk(await asAdmin(BRIDAL_GROUPS));
  });

  it('Eventos desligado recusa bridalGroups e contracts (dependência)', async () => {
    await setOrgModulesOff(w.orgId, ['eventos']);
    const asAdmin = gqlAs(w, w.tokens.admin);
    expectModuleDisabled(await asAdmin(BRIDAL_GROUPS));
    expectModuleDisabled(await asAdmin(CONTRACTS));
  });

  it('MANAGER com Comercial desligado tem o mesmo corte do ADMIN', async () => {
    const asManager = gqlAs(w, w.tokens.manager);
    expectOk(await asManager(LEADS));
    await setOrgModulesOff(w.orgId, ['comercial']);
    expectModuleDisabled(await asManager(LEADS));
  });

  it('nenhuma recusa por módulo desloga (sem FORBIDDEN/UNAUTHENTICATED)', async () => {
    await setOrgModulesOff(w.orgId, ['comercial', 'produtos', 'comanda', 'financeiro', 'eventos']);
    const asAdmin = gqlAs(w, w.tokens.admin);
    for (const q of [LEADS, PRODUCTS, COMANDAS, COMMISSION_RECORDS, FORECAST, CREDIT_BALANCES, CONTRACTS, BRIDAL_GROUPS]) {
      const code = (await asAdmin(q)).errors?.[0]?.extensions?.code;
      expect(code).toBe('ACCESS_DENIED');
      expect(code).not.toBe('FORBIDDEN');
      expect(code).not.toBe('UNAUTHENTICATED');
    }
    // o Núcleo segue funcionando com o mesmo token
    expectOk(await asAdmin(SERVICES));
  });
});
