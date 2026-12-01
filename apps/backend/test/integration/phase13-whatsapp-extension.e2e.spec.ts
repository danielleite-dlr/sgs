import request from 'supertest';
import { adminPrisma } from './setup';
import { newExtensionToken } from '../../src/commercial/whatsapp-ext/extension-token';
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

const STATUS = `query { commercialExtensionToken { active prefix createdAt lastUsedAt } }`;
const GENERATE = `mutation { generateCommercialExtensionToken { token status { active prefix } } }`;
const REVOKE = `mutation { revokeCommercialExtensionToken { active } }`;

describe('extensão do WhatsApp Web', () => {
  let w: Phase9World;
  let asAttendant: Gql;
  let asManager: Gql;
  let attendantToken: string;
  let managerToken: string;

  const api = (token: string | null) => {
    const srv = w.app.getHttpServer();
    const auth = (r: request.Test) => (token ? r.set('Authorization', `Bearer ${token}`) : r);
    return {
      get: (path: string, q: Record<string, string> = {}) =>
        auth(request(srv).get(`/public/whatsapp-ext/${path}`).query(q)),
      post: (path: string, body: Record<string, unknown> = {}) =>
        auth(request(srv).post(`/public/whatsapp-ext/${path}`).send(body)),
      patch: (path: string, body: Record<string, unknown> = {}) =>
        auth(request(srv).patch(`/public/whatsapp-ext/${path}`).send(body)),
    };
  };

  beforeAll(async () => {
    w = await createPhase9World('p13wa');
    asAttendant = gqlAs(w, w.tokens.attendant);
    asManager = gqlAs(w, w.tokens.manager);
    attendantToken = (await asAttendant(GENERATE)).data.generateCommercialExtensionToken.token;
    managerToken = (await asManager(GENERATE)).data.generateCommercialExtensionToken.token;
  });

  afterAll(async () => {
    await destroyPhase9World(w);
  });

  describe('token', () => {
    it('gera, mostra o status, só guarda o hash e revoga o anterior ao gerar de novo', async () => {
      const g = (await asAttendant(GENERATE)).data.generateCommercialExtensionToken;
      expect(g.token).toMatch(/^sgsx_[0-9a-f]{32}_/);
      expect(g.token).toContain(g.status.prefix);
      const rows = await adminPrisma.commercialExtensionToken.findMany({
        where: { memberId: w.members.attendant },
      });
      expect(rows.every((r) => !r.tokenHash.includes(g.token))).toBe(true);
      expect(rows.filter((r) => r.revokedAt === null)).toHaveLength(1);

      expect((await api(attendantToken).get('ping')).status).toBe(401); // o antigo caiu
      const ping = await api(g.token).get('ping');
      expect(ping.status).toBe(200);
      expect(ping.body).toMatchObject({ ok: true, canWrite: true });
      attendantToken = g.token;

      const st = (await asAttendant(STATUS)).data.commercialExtensionToken;
      expect(st).toMatchObject({ active: true, prefix: g.status.prefix });
      expect(st.lastUsedAt).not.toBeNull();
    });

    it('sem token, token malformado ou revogado: 401', async () => {
      expect((await api(null).get('ping')).status).toBe(401);
      expect((await api('sgsx_abc').get('ping')).status).toBe(401);
      const tmp = (await asManager(GENERATE)).data.generateCommercialExtensionToken.token;
      await asManager(REVOKE);
      expect((await api(tmp).get('ping')).status).toBe(401);
      managerToken = (await asManager(GENERATE)).data.generateCommercialExtensionToken.token;
    });

    it('quem não tem Leads/Pipeline não gera pelo app e o token não passa', async () => {
      const asPro = gqlAs(w, w.tokens.proA);
      const r = await asPro(GENERATE);
      expect(r.errors?.[0]).toBeTruthy();
      const t = newExtensionToken(w.orgId);
      await adminPrisma.commercialExtensionToken.create({
        data: { organizationId: w.orgId, memberId: w.members.proA, tokenHash: t.hash, tokenPrefix: t.prefix },
      });
      const ping = await api(t.token).get('ping');
      expect(ping.status).toBe(403);
      expect(ping.body.code ?? ping.body.message?.code).toBeDefined();
    });
  });

  describe('busca do contato', () => {
    it('acha pelo telefone (com 55 e sem o 9) e traz negócio, etapas, pacotes e histórico', async () => {
      const leadId = await insertLeadRow(w, { phone: '(11) 98765-4321', createdBy: w.members.attendant });
      const dealId = await insertDealRow(w, { leadId, assignee: w.members.attendant });
      const r = await api(attendantToken).get('lookup', { phone: '551187654321', name: 'Qualquer' });
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ found: true, matchedBy: 'phone', lead: { id: leadId } });
      expect(r.body.deal.id).toBe(dealId);
      expect(r.body.stages.map((s: { name: string }) => s.name)).toEqual(['Novo', 'Contato', 'Proposta', 'Negociação']);
      expect(r.body.packages.length).toBeGreaterThan(0);
      expect(r.body.me).toMatchObject({ memberId: w.members.attendant, scopeAll: false });
      expect(r.body.assignees).toEqual([]); // atendente não troca responsável
    });

    it('sem telefone, acha pelo nome com apelido do WhatsApp', async () => {
      const leadId = await insertLeadRow(w, { fullName: 'Juliana Sabino Prado', phone: null, email: 'ju@t.com' });
      await insertDealRow(w, { leadId, assignee: w.members.attendant });
      const r = await api(attendantToken).get('lookup', { name: 'Noiva Juliana Sabino Prado 25/07' });
      expect(r.body).toMatchObject({ found: true, matchedBy: 'name', lead: { id: leadId } });
    });

    it('atendente não enxerga lead da gestão; gerente enxerga', async () => {
      const leadId = await insertLeadRow(w, { phone: '(21) 97777-1212' });
      await insertDealRow(w, { leadId, assignee: null });
      const att = await api(attendantToken).get('lookup', { phone: '21977771212' });
      expect(att.body.found).toBe(false);
      const mgr = await api(managerToken).get('lookup', { phone: '21977771212' });
      expect(mgr.body.found).toBe(true);
      expect(mgr.body.assignees.length).toBeGreaterThan(0);
    });

    it('sem telefone e sem nome: 400; id malformado: 422', async () => {
      expect((await api(attendantToken).get('lookup')).status).toBe(400);
      expect((await api(attendantToken).get('lookup', { leadId: 'x' })).status).toBe(422);
    });
  });

  describe('gravações', () => {
    it('cadastra lead + negócio na 1ª etapa, origem WhatsApp, com a atendente responsável', async () => {
      const r = await api(attendantToken).post('leads', {
        fullName: 'Marina Contato Novo',
        phone: '+55 31 99123-4567',
        kind: 'debutante',
        eventDate: '2027-05-10',
      });
      expect(r.status).toBe(201);
      const deal = await adminPrisma.commercialDeal.findUniqueOrThrow({
        where: { id: r.body.dealId },
        include: { stage: true, lead: true },
      });
      expect(deal).toMatchObject({ kind: 'debutante', source: 'whatsapp', assigneeMemberId: w.members.attendant });
      expect(deal.stage.name).toBe('Novo');
      expect(deal.lead).toMatchObject({ source: 'whatsapp', createdBy: w.members.attendant });
      const again = await api(attendantToken).get('lookup', { phone: '31991234567' });
      expect(again.body.found).toBe(true);
      expect(again.body.interactions[0].type).toBe('system'); // "Negócio criado…"
    });

    it('nome inválido volta 422 com a mensagem do Comercial', async () => {
      const r = await api(attendantToken).post('leads', { fullName: '', phone: '11911112222' });
      expect(r.status).toBe(422);
      expect(r.body.message).toBeTruthy();
    });

    it('salva etapa e data, ignora troca de responsável da atendente e grava histórico', async () => {
      const leadId = await insertLeadRow(w, { createdBy: w.members.attendant });
      const dealId = await insertDealRow(w, { leadId, assignee: w.members.attendant });
      const contato = await stageIdOf(w.orgId, 'Contato');
      const r = await api(attendantToken).patch(`deals/${dealId}`, {
        stageId: contato,
        eventDate: '2027-09-01',
        assigneeMemberId: w.attendantB.memberId,
      });
      expect(r.status).toBe(200);
      const d = await adminPrisma.commercialDeal.findUniqueOrThrow({ where: { id: dealId } });
      expect(d.stageId).toBe(contato);
      expect(d.eventDate?.toISOString().slice(0, 10)).toBe('2027-09-01');
      expect(d.assigneeMemberId).toBe(w.members.attendant);
      const hist = await adminPrisma.commercialInteraction.findMany({ where: { dealId, type: 'system' } });
      expect(hist.map((h) => h.notes).join(' ')).toContain('Etapa: Novo → Contato.');
    });

    it('registra ligação e resolve lembrete', async () => {
      const leadId = await insertLeadRow(w, { createdBy: w.members.attendant });
      const dealId = await insertDealRow(w, { leadId, assignee: w.members.attendant });
      const i = await api(attendantToken).post('interactions', {
        leadId,
        dealId,
        type: 'call',
        notes: 'Atendeu: quer orçamento',
      });
      expect(i.status).toBe(201);
      const auto = await adminPrisma.commercialReminder.findFirstOrThrow({ where: { dealId, source: 'auto' } });
      const c = await api(attendantToken).post(`reminders/${auto.id}/complete`);
      expect(c.status).toBe(200);
      const after = await adminPrisma.commercialReminder.findUniqueOrThrow({ where: { id: auto.id } });
      expect(after.completedAt).not.toBeNull();
      const bad = await api(attendantToken).post('interactions', { leadId, type: 'fax' });
      expect(bad.status).toBe(422);
    });

    it('atualiza o telefone do lead', async () => {
      const leadId = await insertLeadRow(w, { createdBy: w.members.attendant });
      await insertDealRow(w, { leadId, assignee: w.members.attendant });
      const r = await api(attendantToken).patch(`leads/${leadId}/phone`, { phone: '(41) 99876-5432' });
      expect(r.status).toBe(200);
      const l = await adminPrisma.commercialLead.findUniqueOrThrow({ where: { id: leadId } });
      expect(l.phoneDigits).toBe('41998765432');
    });
  });
});
