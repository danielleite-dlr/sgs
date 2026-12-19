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

const LEADS = `query($f: CommercialLeadFilter) {
  commercialLeads(filter: $f) {
    total
    items { id activeDeal { id stageId stageName stageColor assigneeName } }
  }
}`;
const REPORT = `query($f: CommercialReportFilter!) {
  commercialReport(filter: $f) { rows { dealId leadName } }
}`;

/**
 * Dia LOCAL da organização, não o dia em UTC. O relatório filtra por
 * `America/Sao_Paulo`; `toISOString()` devolve o dia em UTC, e das 21h à
 * meia-noite daqui os dois são dias diferentes. O filtro de "hoje" caía no dia
 * seguinte e não achava o que o próprio teste tinha acabado de criar — o CI
 * roda em UTC e começou a esbarrar nisso nos builds da noite.
 */
const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

describe('listas do Comercial no modelo Atimos', () => {
  let w: Phase9World;
  let asManager: Gql;

  beforeAll(async () => {
    w = await createPhase9World('p13list');
    asManager = gqlAs(w, w.tokens.manager);
  });

  afterAll(async () => {
    await destroyPhase9World(w);
  });

  it('leads: filtro por etapa do negócio aberto e activeDeal com etapa e responsável', async () => {
    const contato = await stageIdOf(w.orgId, 'Contato');
    const a = await insertLeadRow(w, { fullName: 'Etapa Contato' });
    const dealA = await insertDealRow(w, { leadId: a, stageName: 'Contato', assignee: w.members.attendant });
    const b = await insertLeadRow(w, { fullName: 'Etapa Novo' });
    await insertDealRow(w, { leadId: b });
    const c = await insertLeadRow(w, { fullName: 'Perdido em Contato' });
    await insertDealRow(w, { leadId: c, status: 'lost' });

    const r = await asManager(LEADS, { f: { stageId: contato, limit: 50 } });
    const ids = r.data.commercialLeads.items.map((i: { id: string }) => i.id);
    expect(ids).toContain(a);
    expect(ids).not.toContain(b);
    expect(ids).not.toContain(c);

    const all = await asManager(LEADS, { f: { limit: 200 } });
    const byId = new Map(
      all.data.commercialLeads.items.map((i: { id: string; activeDeal: unknown }) => [i.id, i.activeDeal]),
    );
    expect(byId.get(a)).toMatchObject({ id: dealA, stageId: contato, stageName: 'Contato' });
    expect((byId.get(a) as { assigneeName: string }).assigneeName).toBeTruthy();
    expect(byId.get(c)).toBeNull(); // só negócio perdido: sem negócio ativo
  });

  it('relatório: busca por nome do lead', async () => {
    const l = await insertLeadRow(w, { fullName: 'Zuleica Buscável' });
    const d = await insertDealRow(w, { leadId: l });
    await insertDealRow(w, { leadId: await insertLeadRow(w, { fullName: 'Outra Pessoa' }) });
    const r = await asManager(REPORT, { f: { from: today(), to: today(), search: 'zuleica' } });
    expect(r.data.commercialReport.rows.map((x: { dealId: string }) => x.dealId)).toEqual([d]);

    const long = await asManager(REPORT, { f: { from: today(), to: today(), search: 'x'.repeat(101) } });
    expect(long.errors?.[0]?.message ?? JSON.stringify(long)).toMatch(/100 caracteres|SEARCH_TOO_LONG/);
  });
});
