import request from 'supertest';
import { adminPrisma } from './setup';
import {
  createPhase4World,
  destroyPhase4World,
  gqlAs,
  insertBridalGroupRow,
  makeContractReady,
  attachPackage,
  type Phase4World,
} from './helpers/phase4-fixtures';
import { deletePhase4Rows } from './helpers/phase4-cleanup';

/**
 * Fase 16 — assinatura eletrônica pela ZapSign.
 *
 * A API deles não é chamada de verdade: `fetch` é trocado por um dublê, porque cada
 * documento criado lá custa no plano da conta.
 */

const SETTINGS = `{ contractSettings {
  zapsign { configured tokenLast4 sandbox signerName signerEmail webhookUrl webhookHeader }
} }`;

const UPDATE = `mutation($input: UpdateContractSettingsInput!) {
  updateContractSettings(input: $input) {
    settings { zapsign { configured tokenLast4 sandbox signerName signerEmail webhookHeader } }
    errors { code message field }
  }
}`;

const GENERATE = `mutation($id: ID!) {
  generateContractSignatureLink(contractId: $id) {
    request {
      id status sandbox version
      signers { party name email signUrl status }
    }
    errors { code message field }
  }
}`;

const SIGNATURE = `query($id: ID!) {
  contractSignature(contractId: $id) {
    id status sandbox signers { party signUrl status }
  }
}`;

const CREATE = `mutation($input: CreateContractInput!) {
  createContract(input: $input) { contract { id } errors { code message } }
}`;

const TOKEN = 'zapsign-token-de-teste-123456';

interface FetchCall {
  url: string;
  init: RequestInit;
}

describe('Fase 16 - assinatura eletrônica (ZapSign)', () => {
  let w: Phase4World;
  const orgFilter = `SELECT id FROM organizations WHERE legal_name LIKE 'p16zs-%'`;
  const calls: FetchCall[] = [];
  let realFetch: typeof fetch;

  beforeAll(async () => {
    w = await createPhase4World('p16zs');
    realFetch = global.fetch;
  });
  afterAll(async () => {
    global.fetch = realFetch;
    await destroyPhase4World(w);
  });
  afterEach(async () => {
    global.fetch = realFetch;
    calls.length = 0;
    await deletePhase4Rows(orgFilter);
    await adminPrisma.contractSettings.deleteMany({ where: { organizationId: w.orgId } });
  });

  const adm = () => gqlAs(w, w.tokens.admin);

  /** Dublê da ZapSign: registra a chamada e devolve a resposta de criação. */
  function fakeZapSign(over: Record<string, unknown> = {}): void {
    global.fetch = (async (url: string | URL, init: RequestInit = {}) => {
      calls.push({ url: String(url), init });
      return {
        ok: true,
        status: 200,
        json: async () => ({
          token: 'doc-token-1',
          status: 'pending',
          sandbox: true,
          name: 'Contrato',
          signed_file: null,
          signers: [
            {
              token: 'signer-cli',
              sign_url: 'https://app.zapsign.com.br/verificar/cli',
              name: 'Noiva Teste',
              email: 'noiva@exemplo.com',
              status: 'new',
              signed_at: null,
              external_id: 'contractor',
            },
            {
              token: 'signer-studio',
              sign_url: 'https://app.zapsign.com.br/verificar/std',
              name: 'Jéssica',
              email: 'studio@exemplo.com',
              status: 'new',
              signed_at: null,
              external_id: 'studio',
            },
          ],
          ...over,
        }),
        text: async () => '',
      } as unknown as Response;
    }) as typeof fetch;
  }

  async function configure(sandbox = true): Promise<string> {
    const r = await adm()(UPDATE, {
      input: {
        zapsign: {
          apiToken: TOKEN,
          sandbox,
          signerName: 'Jéssica',
          signerEmail: 'studio@exemplo.com',
        },
      },
    });
    expect(r.data.updateContractSettings.errors).toEqual([]);
    const row = await adminPrisma.contractSettings.findUniqueOrThrow({
      where: { organizationId: w.orgId },
      select: { zapsignWebhookSecret: true },
    });
    return row.zapsignWebhookSecret!;
  }

  /**
   * Contrato pronto para enviar. Criado pela própria mutation: inserir a linha na mão
   * deixa o orçamento sem itens, e o snapshot não fecha com o total.
   */
  async function readyContract(): Promise<string> {
    const grp = await insertBridalGroupRow(w, { companions: 0, eventDate: '2030-06-15' });
    await makeContractReady(w, grp);
    const created = await adm()(CREATE, {
      input: {
        groupId: grp.groupId,
        items: [
          { groupMemberId: grp.brideMemberId, serviceId: w.serviceId, unitPrice: '1000.00' },
        ],
        depositAmount: '300.00',
      },
    });
    expect(created.data.createContract.errors).toEqual([]);
    const contractId = created.data.createContract.contract.id as string;
    await attachPackage(w, contractId);
    return contractId;
  }

  it('o token não volta pela API: só "configurado" e os 4 últimos', async () => {
    await configure();
    const r = await adm()(SETTINGS);
    const z = r.data.contractSettings.zapsign;
    expect(z.configured).toBe(true);
    expect(z.tokenLast4).toBe(TOKEN.slice(-4));
    expect(JSON.stringify(r)).not.toContain(TOKEN);
    // o cabeçalho secreto é gerado por nós e não é o token da API
    expect(z.webhookHeader).toContain('X-SGS-Webhook-Secret:');
    // a URL do callback leva a empresa: é ela que diz de quem é o evento
    expect(z.webhookUrl).toContain(`/public/zapsign/webhook/${w.orgId}`);
    expect(z.webhookHeader).not.toContain(TOKEN);
  });

  it('sem token configurado, o envio avisa onde configurar', async () => {
    const contractId = await readyContract();
    const r = await adm()(GENERATE, { id: contractId });
    const payload = r.data.generateContractSignatureLink;
    expect(payload.request).toBeNull();
    expect(payload.errors[0].code).toBe('ZAPSIGN_NOT_CONFIGURED');
    expect(payload.errors[0].message).toContain('Configurações');
  });

  it('token sem quem assina pelo studio também não envia', async () => {
    await adm()(UPDATE, { input: { zapsign: { apiToken: TOKEN, signerEmail: '' } } });
    const contractId = await readyContract();
    const r = await adm()(GENERATE, { id: contractId });
    expect(r.data.generateContractSignatureLink.errors[0].code).toBe('ZAPSIGN_NO_SIGNER');
  });

  it('envia o contrato e devolve os dois links de assinatura', async () => {
    await configure();
    fakeZapSign();
    const contractId = await readyContract();

    const r = await adm()(GENERATE, { id: contractId });
    const req = r.data.generateContractSignatureLink.request;
    expect(r.data.generateContractSignatureLink.errors).toEqual([]);
    expect(req.status).toBe('pending');
    expect(req.signers).toHaveLength(2);
    const byParty = Object.fromEntries(
      (req.signers as { party: string; signUrl: string }[]).map((s) => [s.party, s.signUrl]),
    );
    expect(byParty.contractor).toBe('https://app.zapsign.com.br/verificar/cli');
    expect(byParty.studio).toBe('https://app.zapsign.com.br/verificar/std');

    // a chamada foi para o endpoint de criação, com o token no header
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('https://api.zapsign.com.br/api/v1/docs/');
    const headers = calls[0]!.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Bearer ${TOKEN}`);

    const body = JSON.parse(String(calls[0]!.init.body)) as Record<string, unknown>;
    expect(body.external_id).toBe(contractId);
    // quem entrega o link é a usuária: a ZapSign não dispara e-mail nem WhatsApp
    expect(body.disable_signer_emails).toBe(true);
    for (const s of body.signers as Record<string, unknown>[]) {
      expect(s.send_automatic_email).toBe(false);
      expect(s.send_automatic_whatsapp).toBe(false);
    }
    expect(String(body.base64_pdf)).not.toContain('data:');

    // e a consulta devolve o mesmo envio depois
    const q = await adm()(SIGNATURE, { id: contractId });
    expect(q.data.contractSignature.id).toBe(req.id);
  });

  it('o webhook com segredo errado não muda nada', async () => {
    await configure();
    fakeZapSign();
    const contractId = await readyContract();
    await adm()(GENERATE, { id: contractId });

    const res = await request(w.app.getHttpServer())
      .post(`/public/zapsign/webhook/${w.orgId}`)
      .set('x-sgs-webhook-secret', 'segredo-errado')
      .send({ event_type: 'doc_signed', token: 'doc-token-1', status: 'signed', signers: [] });
    // de fora, todo callback é 200: não se diz a quem chamou o que deu errado
    expect(res.status).toBe(201);

    const contract = await adminPrisma.contract.findUniqueOrThrow({ where: { id: contractId } });
    expect(contract.acceptedAt).toBeNull();
    const sr = await adminPrisma.contractSignatureRequest.findFirstOrThrow({
      where: { contractId },
    });
    expect(sr.status).toBe('pending');
  });

  it('documento assinado fecha o contrato, e o reenvio do evento não refaz', async () => {
    const secret = await configure();
    fakeZapSign();
    const contractId = await readyContract();
    await adm()(GENERATE, { id: contractId });

    const body = {
      event_type: 'doc_signed',
      token: 'doc-token-1',
      status: 'signed',
      signed_file: null,
      signers: [
        { token: 'signer-cli', status: 'signed', signed_at: '2026-12-22T10:00:00.000Z' },
        { token: 'signer-studio', status: 'signed', signed_at: '2026-12-22T11:00:00.000Z' },
      ],
    };
    const post = () =>
      request(w.app.getHttpServer())
        .post(`/public/zapsign/webhook/${w.orgId}`)
        .set('x-sgs-webhook-secret', secret)
        .send(body);

    await post();
    const after = await adminPrisma.contract.findUniqueOrThrow({ where: { id: contractId } });
    expect(after.status).toBe('active');
    expect(after.acceptedAt).not.toBeNull();
    const sr = await adminPrisma.contractSignatureRequest.findFirstOrThrow({
      where: { contractId },
    });
    expect(sr.status).toBe('signed');
    const signers = await adminPrisma.contractSignatureSigner.findMany({
      where: { requestId: sr.id },
    });
    expect(signers.every((s) => s.status === 'signed')).toBe(true);

    // a ZapSign reenvia o que não recebeu 200: o mesmo evento de novo não muda nada
    const firstAcceptedAt = after.acceptedAt;
    await post();
    const again = await adminPrisma.contract.findUniqueOrThrow({ where: { id: contractId } });
    expect(again.acceptedAt).toEqual(firstAcceptedAt);
  });

  it('assinatura de um só signatário ainda não fecha o contrato', async () => {
    const secret = await configure();
    fakeZapSign();
    const contractId = await readyContract();
    await adm()(GENERATE, { id: contractId });

    // doc_signed dispara a cada signatário; o documento segue "pending"
    await request(w.app.getHttpServer())
      .post(`/public/zapsign/webhook/${w.orgId}`)
      .set('x-sgs-webhook-secret', secret)
      .send({
        event_type: 'doc_signed',
        token: 'doc-token-1',
        status: 'pending',
        signers: [
          { token: 'signer-cli', status: 'signed', signed_at: '2026-12-22T10:00:00.000Z' },
        ],
      });

    const contract = await adminPrisma.contract.findUniqueOrThrow({ where: { id: contractId } });
    expect(contract.acceptedAt).toBeNull();
    const sr = await adminPrisma.contractSignatureRequest.findFirstOrThrow({
      where: { contractId },
    });
    expect(sr.status).toBe('pending');
    const cli = await adminPrisma.contractSignatureSigner.findFirstOrThrow({
      where: { requestId: sr.id, party: 'contractor' },
    });
    expect(cli.status).toBe('signed');
  });

  it('apagar o token desliga a integração e o segredo do webhook', async () => {
    await configure();
    const r = await adm()(UPDATE, { input: { zapsign: { apiToken: '' } } });
    expect(r.data.updateContractSettings.settings.zapsign.configured).toBe(false);
    const row = await adminPrisma.contractSettings.findUniqueOrThrow({
      where: { organizationId: w.orgId },
      select: { zapsignApiToken: true, zapsignWebhookSecret: true },
    });
    expect(row.zapsignApiToken).toBeNull();
    expect(row.zapsignWebhookSecret).toBeNull();
  });

  it('e-mail inválido de quem assina é recusado no campo', async () => {
    const r = await adm()(UPDATE, {
      input: { zapsign: { apiToken: TOKEN, signerEmail: 'não-é-email' } },
    });
    const errs = r.data.updateContractSettings.errors as { code: string; field: string }[];
    expect(errs[0]!.code).toBe('INVALID_ZAPSIGN_EMAIL');
    expect(errs[0]!.field).toBe('zapsign.signerEmail');
  });
});
