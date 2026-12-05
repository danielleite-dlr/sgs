import request from 'supertest';
import { adminPrisma } from './setup';
import { attachPackage, insertBridalGroupRow, makeContractReady } from './helpers/phase4-fixtures';
import {
  createPhase9World,
  destroyPhase9World,
  gqlAs,
  type Phase9World,
} from './helpers/phase9-fixtures';
import { clearOrgOverrides, setOrgModulesOff } from './helpers/phase13-fixtures';

// Fase 13 — caminhos públicos (sem guard) respeitam o módulo: resposta neutra
// com o módulo desligado e volta ao normal ao religar (D-03).

type Gql = (q: string, v?: Record<string, unknown>) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const VALID_CPF = '529.982.247-25';
const CREATE = `mutation($input: CreateContractInput!) {
  createContract(input: $input) { contract { id code } errors { code message } }
}`;
const LINK = `mutation($id: UUID!) { generateContractLink(id: $id) { url errors { code message } } }`;
const FORM_SETTINGS = `query { commercialFormSettings { token } }`;
const FORM_UPDATE = `mutation($i: UpdateCommercialFormSettingsInput!) {
  updateCommercialFormSettings(input: $i) { errors { code } }
}`;
const EXT_GENERATE = `mutation { generateCommercialExtensionToken { token } }`;

let ipSeq = 0;
const freshIp = () => `203.0.113.${(++ipSeq % 250) + 1}`;

describe('13 — endpoints públicos com módulo desligado', () => {
  let w: Phase9World;
  let asAdmin: Gql;

  beforeAll(async () => {
    w = await createPhase9World('p13pub');
    asAdmin = gqlAs(w, w.tokens.admin);
  });
  afterAll(async () => {
    await clearOrgOverrides(w.orgId);
    await destroyPhase9World(w);
  });
  afterEach(async () => {
    await clearOrgOverrides(w.orgId);
  });

  const http = () => request(w.app.getHttpServer());

  describe('contrato por link', () => {
    async function contractLink() {
      const grp = await insertBridalGroupRow(w, { companions: 0, eventDate: '2030-06-15' });
      await makeContractReady(w, grp);
      const created = await asAdmin(CREATE, {
        input: {
          groupId: grp.groupId,
          items: [
            { groupMemberId: grp.brideMemberId, serviceId: w.serviceId, unitPrice: '1000.00' },
          ],
          depositAmount: '300.00',
        },
      });
      const contract = created.data.createContract.contract;
      await attachPackage(w, contract.id);
      const link = await asAdmin(LINK, { id: contract.id });
      const token = (link.data.generateContractLink.url as string).split('/').pop() as string;
      const cur = await adminPrisma.contract.findUniqueOrThrow({ where: { id: contract.id } });
      const ver = await adminPrisma.contractVersion.findFirstOrThrow({
        where: { contractId: contract.id, version: cur.currentVersion },
      });
      return { id: contract.id as string, token, hash: ver.textSha256 };
    }

    const view = (token: string) =>
      http().get(`/public/contracts/${w.orgId}/${token}`).set('X-Forwarded-For', freshIp());
    const accept = (token: string, hash: string) =>
      http()
        .post(`/public/contracts/${w.orgId}/${token}/accept`)
        .set('X-Forwarded-For', freshIp())
        .set('User-Agent', 'jest-agent/1.0')
        .send({ fullName: 'Maria da Silva', cpf: VALID_CPF, accepted: true, textSha256: hash });
    const pdf = (token: string) =>
      http().get(`/public/contracts/${w.orgId}/${token}/pdf`).set('X-Forwarded-For', freshIp());

    it('Contratos desligado: ver e aceitar respondem como link inválido; religar volta', async () => {
      const s = await contractLink();
      const invalid = await view('x'.repeat(43));
      expect(invalid.status).toBe(404);

      await setOrgModulesOff(w.orgId, ['contratos']);
      const off = await view(s.token);
      expect(off.status).toBe(404);
      expect(off.body).toEqual(invalid.body);

      const acc = await accept(s.token, s.hash);
      expect(acc.status).toBe(404);
      expect(acc.body).toEqual(invalid.body);
      const still = await adminPrisma.contract.findUniqueOrThrow({ where: { id: s.id } });
      expect(still.acceptedAt).toBeNull();

      await clearOrgOverrides(w.orgId);
      expect((await view(s.token)).status).toBe(200);
    });

    it('Contratos desligado: PDF do contrato aceito responde 404; religar volta', async () => {
      const s = await contractLink();
      expect((await accept(s.token, s.hash)).status).toBe(201);
      expect((await pdf(s.token)).status).toBe(200);

      await setOrgModulesOff(w.orgId, ['contratos']);
      expect((await pdf(s.token)).status).toBe(404);

      await clearOrgOverrides(w.orgId);
      expect((await pdf(s.token)).status).toBe(200);
    });
  });

  describe('formulário público de lead', () => {
    let formToken: string;
    const path = () => `/public/leads/${w.orgId}/${formToken}`;

    beforeAll(async () => {
      const asManager = gqlAs(w, w.tokens.manager);
      formToken = (await asManager(FORM_SETTINGS)).data.commercialFormSettings.token;
      await asManager(FORM_UPDATE, { i: { isActive: true } });
    });

    it('Comercial desligado: GET e POST dão o 404 neutro e não gravam lead', async () => {
      expect((await http().get(path()).set('X-Forwarded-For', freshIp())).status).toBe(200);
      const invalid = await http()
        .get(`/public/leads/${w.orgId}/${'y'.repeat(43)}`)
        .set('X-Forwarded-For', freshIp());
      expect(invalid.status).toBe(404);

      await setOrgModulesOff(w.orgId, ['comercial']);
      const get = await http().get(path()).set('X-Forwarded-For', freshIp());
      expect(get.status).toBe(404);
      expect(get.body).toEqual(invalid.body);

      const before = await adminPrisma.commercialLead.count({ where: { organizationId: w.orgId } });
      const post = await http().post(path()).set('X-Forwarded-For', freshIp()).send({
        fullName: 'Visitante Módulo',
        phone: '(21) 97777-1313',
        email: 'visitante-p13@exemplo.com',
        kind: 'noiva',
        eventDate: '2027-08-20',
        message: 'Quero um orçamento',
        consent: true,
        website: '',
      });
      expect(post.status).toBe(404);
      const after = await adminPrisma.commercialLead.count({ where: { organizationId: w.orgId } });
      expect(after).toBe(before);

      await clearOrgOverrides(w.orgId);
      expect((await http().get(path()).set('X-Forwarded-For', freshIp())).status).toBe(200);
    });
  });

  describe('extensão do WhatsApp', () => {
    it('Comercial desligado: token válido responde 401 sem ser revogado; religar volta', async () => {
      const token = (await gqlAs(w, w.tokens.manager)(EXT_GENERATE)).data
        .generateCommercialExtensionToken.token as string;
      const ping = () =>
        http().get('/public/whatsapp-ext/ping').set('Authorization', `Bearer ${token}`);
      expect((await ping()).status).toBe(200);

      await setOrgModulesOff(w.orgId, ['comercial']);
      const off = await ping();
      expect(off.status).toBe(401);
      const invalid = await http()
        .get('/public/whatsapp-ext/ping')
        .set('Authorization', 'Bearer sgsx_invalido');
      expect(off.body).toEqual(invalid.body);
      const rows = await adminPrisma.commercialExtensionToken.findMany({
        where: { memberId: w.members.manager, revokedAt: null },
      });
      expect(rows).toHaveLength(1);

      await clearOrgOverrides(w.orgId);
      expect((await ping()).status).toBe(200);
    });
  });
});
