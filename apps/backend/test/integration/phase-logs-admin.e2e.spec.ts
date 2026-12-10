import request from 'supertest';
import { adminPrisma } from './setup';
import {
  createPhase10World,
  destroyPhase10World,
  gqlAs,
  type Phase10World,
} from './helpers/phase10-fixtures';

type Gql = (q: string, v?: Record<string, unknown>) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const ACTIVITY = `query($f: AdminLogFilter) {
  adminActivityLog(filter: $f) {
    total
    entries { id action entityType organizationId organizationName actorName reason metadata createdAt }
  }
}`;
const ACTIONS = `query { adminActivityActions }`;
const SYSTEM = `query($f: AdminSystemLogFilter) {
  adminSystemLog(filter: $f) {
    total
    entries { id kind code operation message actorEmail organizationName metadata createdAt }
  }
}`;

describe('Quick 261209-log — logs no painel de plataforma', () => {
  let w: Phase10World;
  let admin: Gql;
  let orgAdmin: Gql;
  const userIds: string[] = [];
  const stamp = Date.now();

  async function mkPlatformAdmin(tag: string, isPlatformAdmin: boolean) {
    const argon2 = await import('argon2');
    const hash = await argon2.hash('password1234', { type: argon2.argon2id });
    const u = await adminPrisma.user.create({
      data: {
        email: `plog-${tag}-${stamp}@t.com`,
        fullName: `plog ${tag}`,
        passwordHash: hash,
        emailVerifiedAt: new Date(),
        isPlatformAdmin,
      },
    });
    userIds.push(u.id);
    const login = await request(w.app.getHttpServer())
      .post('/graphql')
      .send({
        query: `mutation($i: LoginInput!) { login(input: $i) { accessToken } }`,
        variables: { i: { email: u.email, password: 'password1234' } },
      });
    const token = login.body?.data?.login?.accessToken as string;
    if (!token) throw new Error(`login falhou: ${JSON.stringify(login.body)}`);
    return { id: u.id, email: u.email, gql: gqlAs(w, token) as Gql };
  }

  const seedAudit = (action: string, reason?: string) =>
    adminPrisma.auditLog.create({
      data: {
        organizationId: w.orgId,
        actorMemberId: w.members.admin,
        action,
        entityType: 'teste',
        entityId: w.clientId,
        reason: reason ?? null,
        metadata: { plog: stamp },
      },
    });

  beforeAll(async () => {
    w = await createPhase10World('plog');
    admin = (await mkPlatformAdmin('adm', true)).gql;
    orgAdmin = gqlAs(w, w.tokens.admin) as Gql;
  });

  afterAll(async () => {
    await adminPrisma.auditLog.deleteMany({ where: { entityType: 'teste' } });
    await adminPrisma.platformLog.deleteMany({
      where: { OR: [{ operation: 'teste-plog' }, { actorEmail: { contains: `plog-` } }] },
    });
    // Quem fez login deixou refresh_token apontando para o usuário.
    await adminPrisma.refreshToken.deleteMany({ where: { userId: { in: userIds } } });
    await adminPrisma.platformLog.deleteMany({ where: { userId: { in: userIds } } });
    await adminPrisma.user.deleteMany({ where: { id: { in: userIds } } });
    await destroyPhase10World(w);
  });

  describe('atividade (audit_log)', () => {
    afterEach(async () => {
      await adminPrisma.auditLog.deleteMany({ where: { entityType: 'teste' } });
    });

    it('platform admin lê a atividade com o nome do salão e de quem fez', async () => {
      await seedAudit('plog.um', 'motivo do teste');
      const r = await admin(ACTIVITY, { f: { action: 'plog.um' } });
      expect(r.errors).toBeUndefined();
      const page = r.data.adminActivityLog;
      expect(page.total).toBe(1);
      expect(page.entries[0].action).toBe('plog.um');
      expect(page.entries[0].reason).toBe('motivo do teste');
      expect(page.entries[0].organizationId).toBe(w.orgId);
      expect(page.entries[0].organizationName).toBeTruthy();
      expect(page.entries[0].actorName).toBeTruthy();
      expect(page.entries[0].metadata).toEqual({ plog: stamp });
    });

    it('vem do mais recente para o mais antigo', async () => {
      await seedAudit('plog.antigo');
      await new Promise((r) => setTimeout(r, 15));
      await seedAudit('plog.novo');
      const r = await admin(ACTIVITY, { f: { search: 'plog.' } });
      const acoes = r.data.adminActivityLog.entries.map((e: { action: string }) => e.action);
      expect(acoes.indexOf('plog.novo')).toBeLessThan(acoes.indexOf('plog.antigo'));
    });

    it('filtra por salão, por ação e por busca no motivo', async () => {
      await seedAudit('plog.um', 'agulha no palheiro');
      await seedAudit('plog.dois');
      expect((await admin(ACTIVITY, { f: { action: 'plog.dois' } })).data.adminActivityLog.total).toBe(1);
      expect(
        (await admin(ACTIVITY, { f: { search: 'agulha' } })).data.adminActivityLog.total,
      ).toBe(1);
      const outraOrg = '00000000-0000-4000-8000-000000000000';
      expect(
        (await admin(ACTIVITY, { f: { organizationId: outraOrg } })).data.adminActivityLog.total,
      ).toBe(0);
    });

    it('paginação: total é o do filtro, não o da página', async () => {
      await seedAudit('plog.um');
      await seedAudit('plog.dois');
      await seedAudit('plog.tres');
      const r = await admin(ACTIVITY, { f: { search: 'plog.', limit: 2 } });
      expect(r.data.adminActivityLog.entries).toHaveLength(2);
      expect(r.data.adminActivityLog.total).toBe(3);
      const p2 = await admin(ACTIVITY, { f: { search: 'plog.', limit: 2, offset: 2 } });
      expect(p2.data.adminActivityLog.entries).toHaveLength(1);
      expect(p2.data.adminActivityLog.total).toBe(3);
    });

    it('lista as ações distintas para o filtro da tela', async () => {
      await seedAudit('plog.um');
      const r = await admin(ACTIONS);
      expect(r.data.adminActivityActions).toContain('plog.um');
    });

    it('admin do salão não lê o log da plataforma', async () => {
      const r = await orgAdmin(ACTIVITY, { f: {} });
      expect(r.errors?.[0]?.message).toBeTruthy();
      expect(r.data?.adminActivityLog ?? null).toBeNull();
    });

    it('quem não é platform admin não passa nem pela função do banco', async () => {
      const outro = await mkPlatformAdmin('naoadm', false);
      const r = await outro.gql(ACTIVITY, { f: {} });
      expect(r.errors?.[0]?.message).toBeTruthy();
    });
  });

  describe('sistema (platform_log)', () => {
    it('login com senha errada fica registrado como evento de acesso', async () => {
      const alvo = `plog-senha-${stamp}@t.com`;
      await adminPrisma.user.create({
        data: {
          email: alvo,
          fullName: 'plog senha',
          passwordHash: 'nao-e-hash-valido',
          emailVerifiedAt: new Date(),
        },
      }).then((u) => userIds.push(u.id));

      await request(w.app.getHttpServer())
        .post('/graphql')
        .send({
          query: `mutation($i: LoginInput!) { login(input: $i) { accessToken errors { code } } }`,
          variables: { i: { email: alvo, password: 'senha-errada-mesmo' } },
        });

      // record() é fire-and-forget: a gravação não bloqueia a resposta do login.
      await new Promise((r) => setTimeout(r, 300));
      const r = await admin(SYSTEM, { f: { kind: 'auth', search: alvo } });
      const entries = r.data.adminSystemLog.entries;
      expect(entries.length).toBeGreaterThan(0);
      expect(entries[0].kind).toBe('auth');
      expect(entries[0].actorEmail).toBe(alvo);
      expect(entries[0].operation).toBe('login');
      // A senha tentada nunca pode aparecer no log.
      expect(JSON.stringify(entries[0])).not.toContain('senha-errada-mesmo');
    });

    it('login com e-mail que não existe também fica registrado', async () => {
      const inexistente = `plog-fantasma-${stamp}@t.com`;
      await request(w.app.getHttpServer())
        .post('/graphql')
        .send({
          query: `mutation($i: LoginInput!) { login(input: $i) { accessToken errors { code } } }`,
          variables: { i: { email: inexistente, password: 'qualquer-coisa' } },
        });
      await new Promise((r) => setTimeout(r, 300));
      const r = await admin(SYSTEM, { f: { kind: 'auth', search: inexistente } });
      expect(r.data.adminSystemLog.entries[0].code).toBe('LOGIN_UNKNOWN_EMAIL');
    });

    it('a tela reporta a própria quebra pela rota pública, sem autenticação', async () => {
      const res = await request(w.app.getHttpServer())
        .post('/public/client-errors')
        .send({
          message: 'TypeError: nao da\npara ler x',
          stack: 'at Componente (bundle.js:1)',
          url: 'https://sgs.exemplo/agenda',
          component: 'teste-plog',
        });
      expect(res.status).toBe(204);

      const r = await admin(SYSTEM, { f: { kind: 'client_error', search: 'nao da' } });
      const entry = r.data.adminSystemLog.entries[0];
      expect(entry.kind).toBe('client_error');
      expect(entry.code).toBe('CLIENT_CRASH');
      expect(entry.operation).toBe('teste-plog');
      // Texto de fora entra achatado: ninguém escreve linha falsa no log.
      expect(entry.message).toBe('TypeError: nao da para ler x');
    });

    it('relato sem mensagem é descartado em silêncio', async () => {
      const antes = (await admin(SYSTEM, { f: { kind: 'client_error' } })).data.adminSystemLog.total;
      const res = await request(w.app.getHttpServer())
        .post('/public/client-errors')
        .send({ stack: 'só stack', url: 'https://sgs.exemplo/x' });
      expect(res.status).toBe(204);
      const depois = (await admin(SYSTEM, { f: { kind: 'client_error' } })).data.adminSystemLog.total;
      expect(depois).toBe(antes);
    });

    it('admin do salão não lê o log de sistema', async () => {
      const r = await orgAdmin(SYSTEM, { f: {} });
      expect(r.errors?.[0]?.message).toBeTruthy();
      expect(r.data?.adminSystemLog ?? null).toBeNull();
    });
  });
});
