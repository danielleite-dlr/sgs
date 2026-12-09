import request from 'supertest';
import { adminPrisma } from './setup';
import {
  createPhase10World,
  destroyPhase10World,
  gqlAs,
  type Phase10World,
} from './helpers/phase10-fixtures';
import {
  CLINICA_GROUP_ID,
  STUDIO_GROUP_ID,
  clearOrgOverrides,
  createTempGroup,
  deleteTempGroup,
  setOrgGroup,
} from './helpers/phase13-fixtures';

type Gql = (q: string, v?: Record<string, unknown>) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const STUDIO = [
  'comanda',
  'comercial',
  'comissoes',
  'contratos',
  'eventos',
  'financeiro',
  'pacotes',
  'produtos',
];
const TEMP_MODULES = STUDIO;

const CLIENT_FIELDS = `organizationId groupId groupName effectiveModules moduleExceptions { moduleId enabled }`;
const SET_MODULE = `mutation($i: AdminSetOrganizationModuleInput!) {
  adminSetOrganizationModule(input: $i) {
    client { ${CLIENT_FIELDS} }
    cascaded { moduleId because }
    errors { code message }
  }
}`;
const SET_GROUP = `mutation($i: AdminSetOrganizationGroupInput!) {
  adminSetOrganizationGroup(input: $i) {
    client { ${CLIENT_FIELDS} }
    errors { code message }
  }
}`;
const UPDATE_GROUP = `mutation($i: AdminUpdateGroupInput!) {
  adminUpdateGroup(input: $i) {
    group { id name enabledModules orgCount }
    cascaded { moduleId because }
    errors { code message }
  }
}`;
const CREATE_GROUP = `mutation($i: AdminCreateGroupInput!) {
  adminCreateGroup(input: $i) { group { id name } errors { code message } }
}`;
const DELETE_GROUP = `mutation($g: UUID!) {
  adminDeleteGroup(groupId: $g) { deleted errors { code message } }
}`;
const CLIENTS = `query { adminClients { ${CLIENT_FIELDS} } }`;
const PREVIEW = `query($i: AdminModuleChangePreviewInput!) {
  adminModuleChangePreview(input: $i) {
    affectedOrgCount turningOff turningOn cascaded { moduleId because }
    hidden { organizationId tradeName message } hiddenMoreCount dependencyError
  }
}`;
const LEADS = `query { commercialLeads { total } }`;
const BRIDAL = `query { bridalGroups { id } }`;
const CREATE_CLIENT = `mutation($i: AdminCreateClientInput!) {
  adminCreateClient(input: $i) {
    temporaryPassword
    errors { code message }
  }
}`;

describe('13 — API admin de grupos e módulos', () => {
  let w: Phase10World;
  let master: Gql;
  let plain: Gql;
  let asOrgAdmin: Gql;
  const userIds: string[] = [];
  const tempGroups: string[] = [];
  const createdEmails: string[] = [];
  const stamp = Date.now();

  async function mkPlatformUser(tag: string, isMaster: boolean) {
    const argon2 = await import('argon2');
    const hash = await argon2.hash('password1234', { type: argon2.argon2id });
    const u = await adminPrisma.user.create({
      data: {
        email: `p13adm-${tag}-${stamp}@t.com`,
        fullName: `p13adm ${tag}`,
        passwordHash: hash,
        emailVerifiedAt: new Date(),
        isPlatformAdmin: true,
        isPlatformMaster: isMaster,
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
    return { id: u.id, gql: gqlAs(w, token) as Gql };
  }

  let masterId: string;
  let plainId: string;

  beforeAll(async () => {
    w = await createPhase10World('p13adm');
    const m = await mkPlatformUser('master', true);
    const p = await mkPlatformUser('plain', false);
    master = m.gql;
    masterId = m.id;
    plain = p.gql;
    plainId = p.id;
    asOrgAdmin = gqlAs(w, w.tokens.admin) as Gql;
  });

  afterEach(async () => {
    await clearOrgOverrides(w.orgId);
    await setOrgGroup(w.orgId, STUDIO_GROUP_ID);
    await adminPrisma.auditLog.deleteMany({
      where: {
        organizationId: w.orgId,
        action: {
          in: [
            'group_modules_changed',
            'org_module_override_set',
            'org_group_changed',
          ],
        },
      },
    });
    while (tempGroups.length) await deleteTempGroup(tempGroups.pop() as string);
  });

  afterAll(async () => {
    for (const email of createdEmails) {
      const org = await adminPrisma.organization.findFirst({
        where: { email },
      });
      if (org) {
        await adminPrisma.$executeRaw`DELETE FROM audit_log WHERE organization_id = ${org.id}::uuid`;
        await adminPrisma.$executeRaw`DELETE FROM organization_module_overrides WHERE organization_id = ${org.id}::uuid`;
        await adminPrisma.member.deleteMany({
          where: { organizationId: org.id },
        });
        await adminPrisma.organization.delete({ where: { id: org.id } });
      }
      await adminPrisma.$executeRaw`DELETE FROM refresh_tokens WHERE user_id IN (SELECT id FROM users WHERE email = ${email})`;
      await adminPrisma.user.deleteMany({ where: { email } });
    }
    await adminPrisma.refreshToken.deleteMany({
      where: { userId: { in: userIds } },
    });
    await adminPrisma.user.deleteMany({ where: { id: { in: userIds } } });
    await destroyPhase10World(w);
  });

  const audits = (action: string) =>
    adminPrisma.auditLog.findMany({
      where: { organizationId: w.orgId, action },
    });

  it('adminModules devolve os módulos com label e requires', async () => {
    const r = await plain(
      `query { adminModules { id label requires } }`,
    );
    expect(r.errors).toBeUndefined();
    expect(r.data.adminModules).toHaveLength(10);
    const contratos = r.data.adminModules.find(
      (m: { id: string }) => m.id === 'contratos',
    );
    expect(contratos.requires).toEqual(['eventos']);
  });

  it('adminGroups (não-master) lista os grupos semeados e temporários', async () => {
    const id = await createTempGroup('p13adm-list', TEMP_MODULES);
    tempGroups.push(id);
    const r = await plain(`query { adminGroups { id name enabledModules orgCount } }`);
    expect(r.errors).toBeUndefined();
    const ids = r.data.adminGroups.map((g: { id: string }) => g.id);
    expect(ids).toEqual(
      expect.arrayContaining([STUDIO_GROUP_ID, CLINICA_GROUP_ID, id]),
    );
    expect(r.data.adminGroups.length).toBeGreaterThanOrEqual(4);
  });

  it('criar, renomear e excluir grupo: não-master FORBIDDEN, master ok', async () => {
    const name = `p13adm criado ${stamp}`;
    const denied = await plain(CREATE_GROUP, {
      i: { name, enabledModules: ['comanda'] },
    });
    expect(JSON.stringify(denied.errors)).toContain('platform master only');

    const ok = await master(CREATE_GROUP, {
      i: { name, enabledModules: ['comanda'] },
    });
    expect(ok.data.adminCreateGroup.errors).toEqual([]);
    const id = ok.data.adminCreateGroup.group.id as string;
    tempGroups.push(id);

    const dupe = await master(CREATE_GROUP, {
      i: { name: name.toUpperCase(), enabledModules: [] },
    });
    expect(dupe.data.adminCreateGroup.errors[0].code).toBe('GROUP_NAME_TAKEN');

    const deniedUpdate = await plain(UPDATE_GROUP, {
      i: { groupId: id, name: `${name} 2` },
    });
    expect(JSON.stringify(deniedUpdate.errors)).toContain(
      'platform master only',
    );
    const renamed = await master(UPDATE_GROUP, {
      i: { groupId: id, name: `${name} 2` },
    });
    expect(renamed.data.adminUpdateGroup.errors).toEqual([]);
    expect(renamed.data.adminUpdateGroup.group.name).toBe(`${name} 2`);

    const deniedDelete = await plain(DELETE_GROUP, { g: id });
    expect(JSON.stringify(deniedDelete.errors)).toContain(
      'platform master only',
    );
    const del = await master(DELETE_GROUP, { g: id });
    expect(del.data.adminDeleteGroup).toEqual({ deleted: true, errors: [] });
    tempGroups.pop();

    const def = await master(DELETE_GROUP, { g: STUDIO_GROUP_ID });
    expect(def.data.adminDeleteGroup.errors[0].code).toBe('GROUP_DEFAULT');
  });

  it('master desliga comanda no grupo: cascata inclui comissoes, vale sem relogar e audita', async () => {
    const id = await createTempGroup('p13adm-upd', TEMP_MODULES);
    tempGroups.push(id);
    await setOrgGroup(w.orgId, id);

    const before = await asOrgAdmin(
      `query($a: String!, $b: String!) { comandas(from: $a, to: $b) { id } }`,
      { a: '2026-01-01', b: '2026-01-02' },
    );
    expect(before.errors).toBeUndefined();

    const r = await master(UPDATE_GROUP, {
      i: {
        groupId: id,
        enabledModules: TEMP_MODULES.filter((m) => m !== 'comanda'),
      },
    });
    expect(r.data.adminUpdateGroup.errors).toEqual([]);
    expect(
      r.data.adminUpdateGroup.cascaded.map((c: { moduleId: string }) => c.moduleId),
    ).toContain('comissoes');

    const after = await asOrgAdmin(
      `query($a: String!, $b: String!) { comandas(from: $a, to: $b) { id } }`,
      { a: '2026-01-01', b: '2026-01-02' },
    );
    expect(JSON.stringify(after.errors)).toContain('módulo desligado');

    const rows = await audits('group_modules_changed');
    expect(rows).toHaveLength(1);
    expect(rows[0].actorMemberId).toBeNull();
    expect((rows[0].metadata as { actorUserId: string }).actorUserId).toBe(
      masterId,
    );
  });

  it('admin (não-master) abre exceção: desliga comercial, lista mostra, audita', async () => {
    const r = await plain(SET_MODULE, {
      i: { organizationId: w.orgId, moduleId: 'comercial', enabled: false },
    });
    expect(r.errors).toBeUndefined();
    expect(r.data.adminSetOrganizationModule.errors).toEqual([]);

    const leads = await asOrgAdmin(LEADS);
    expect(JSON.stringify(leads.errors)).toContain('módulo desligado');

    const list = await plain(CLIENTS);
    const mine = list.data.adminClients.find(
      (c: { organizationId: string }) => c.organizationId === w.orgId,
    );
    expect(mine.moduleExceptions).toEqual([
      { moduleId: 'comercial', enabled: false },
    ]);
    expect(mine.effectiveModules).not.toContain('comercial');

    const rows = await audits('org_module_override_set');
    expect(rows).toHaveLength(1);
    expect((rows[0].metadata as { actorUserId: string }).actorUserId).toBe(
      plainId,
    );

    // volta ao padrão do grupo: a exceção some
    const back = await plain(SET_MODULE, {
      i: { organizationId: w.orgId, moduleId: 'comercial', enabled: null },
    });
    expect(back.data.adminSetOrganizationModule.errors).toEqual([]);
    expect(
      await adminPrisma.organizationModuleOverride.count({
        where: { organizationId: w.orgId },
      }),
    ).toBe(0);
  });

  it('ligar contratos com eventos desligado devolve DEPENDENCY_REQUIRED', async () => {
    await plain(SET_MODULE, {
      i: { organizationId: w.orgId, moduleId: 'eventos', enabled: false },
    });
    const r = await plain(SET_MODULE, {
      i: { organizationId: w.orgId, moduleId: 'contratos', enabled: true },
    });
    const errors = r.data.adminSetOrganizationModule.errors;
    expect(errors[0].code).toBe('DEPENDENCY_REQUIRED');
    expect(errors[0].message).toBe(
      'Ligue Eventos e noivas antes de ligar Contratos.',
    );
  });

  it('trocar de grupo mantém as exceções', async () => {
    await plain(SET_MODULE, {
      i: { organizationId: w.orgId, moduleId: 'comercial', enabled: true },
    });
    // Studio já tem comercial: exceção igual ao grupo não é gravada; força uma
    // exceção real trocando antes para a Clínica
    const toClinica = await plain(SET_GROUP, {
      i: { organizationId: w.orgId, groupId: CLINICA_GROUP_ID },
    });
    expect(toClinica.data.adminSetOrganizationGroup.errors).toEqual([]);
    await plain(SET_MODULE, {
      i: { organizationId: w.orgId, moduleId: 'comercial', enabled: true },
    });
    const r = await plain(SET_GROUP, {
      i: { organizationId: w.orgId, groupId: CLINICA_GROUP_ID },
    });
    const client = r.data.adminSetOrganizationGroup.client;
    expect(client.groupId).toBe(CLINICA_GROUP_ID);
    expect(client.effectiveModules).toContain('comercial');
    expect(client.effectiveModules).not.toContain('eventos');
    expect(client.effectiveModules).not.toContain('contratos');
    expect((await audits('org_group_changed')).length).toBeGreaterThanOrEqual(1);
  });

  it('adminCreateClient exige groupId e nasce no grupo escolhido', async () => {
    const email = `p13adm-novo-${stamp}@t.com`;
    createdEmails.push(email);
    const input = {
      salonName: `p13adm novo ${stamp}`,
      ownerName: 'Dona Nova',
      ownerEmail: email,
    };
    const missing = await plain(CREATE_CLIENT, { i: input });
    expect(missing.errors).toBeDefined();

    const ok = await plain(CREATE_CLIENT, {
      i: { ...input, groupId: CLINICA_GROUP_ID },
    });
    expect(ok.errors).toBeUndefined();
    expect(ok.data.adminCreateClient.errors).toEqual([]);
    const org = await adminPrisma.organization.findFirstOrThrow({
      where: { legalName: input.salonName },
    });
    expect(org.groupId).toBe(CLINICA_GROUP_ID);

    const login = await request(w.app.getHttpServer())
      .post('/graphql')
      .send({
        query: `mutation($i: LoginInput!) { login(input: $i) { accessToken } }`,
        variables: {
          i: {
            email,
            password: ok.data.adminCreateClient.temporaryPassword,
          },
        },
      });
    const token = login.body.data.login.accessToken as string;
    const owner = gqlAs(w, token) as Gql;
    const bridal = await owner(BRIDAL);
    expect(JSON.stringify(bridal.errors)).toContain('módulo desligado');
  });

  it('pré-visualização de grupo conta empresas afetadas e descreve o que fica oculto', async () => {
    const id = await createTempGroup('p13adm-prev', TEMP_MODULES);
    tempGroups.push(id);
    await setOrgGroup(w.orgId, id);
    const r = await plain(PREVIEW, {
      i: {
        scope: 'GROUP',
        groupId: id,
        enabledModules: TEMP_MODULES.filter((m) => m !== 'produtos'),
      },
    });
    expect(r.errors).toBeUndefined();
    const p = r.data.adminModuleChangePreview;
    expect(p.affectedOrgCount).toBe(1);
    expect(p.turningOff).toContain('produtos');
    expect(p.dependencyError).toBeNull();
    expect(p.hidden).toHaveLength(1);
    expect(p.hidden[0].message).toMatch(/^A .+ tem .*produto/);
    expect(p.hidden[0].message).toContain(
      'Ficam ocultos, nada é apagado. Ao religar, volta tudo.',
    );

    // empresa com exceção própria no módulo não conta como afetada
    await plain(SET_MODULE, {
      i: { organizationId: w.orgId, moduleId: 'produtos', enabled: false },
    });
    const again = await plain(PREVIEW, {
      i: {
        scope: 'GROUP',
        groupId: id,
        enabledModules: TEMP_MODULES.filter((m) => m !== 'produtos'),
      },
    });
    expect(again.data.adminModuleChangePreview.affectedOrgCount).toBe(0);
  });

  it('quem não é platform admin é recusado em qualquer operação', async () => {
    const r = await asOrgAdmin(`query { adminGroups { id } }`);
    expect(JSON.stringify(r.errors)).toContain('platform admin only');
    const m = await asOrgAdmin(SET_MODULE, {
      i: { organizationId: w.orgId, moduleId: 'comercial', enabled: false },
    });
    expect(JSON.stringify(m.errors)).toContain('platform admin only');
  });
});
