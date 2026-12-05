import { AdminGroupsService, DEFAULT_GROUP_ID } from './admin-groups.service';

const ORG = '01940000-0000-7000-8000-0000000000aa';
const GROUP = '01940000-0000-7000-8000-0000000000bb';
const ADMIN = '01940000-0000-7000-8000-0000000000cc';

interface Fixture {
  groupModules: string[];
  overrides: { moduleId: string; enabled: boolean }[];
}

function build(fx: Fixture, opts: { clash?: boolean; orgCount?: number } = {}) {
  const tx = {
    organization: {
      findUnique: jest.fn().mockResolvedValue({ groupId: GROUP }),
    },
    companyGroupModule: {
      findMany: jest
        .fn()
        .mockResolvedValue(fx.groupModules.map((moduleId) => ({ moduleId }))),
    },
    organizationModuleOverride: {
      findMany: jest.fn().mockResolvedValue(fx.overrides),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      upsert: jest.fn().mockResolvedValue({}),
    },
    auditLog: { create: jest.fn().mockResolvedValue({}) },
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  const prisma = {
    companyGroup: {
      findFirst: jest.fn().mockResolvedValue(opts.clash ? { id: 'x' } : null),
      delete: jest.fn().mockResolvedValue({}),
    },
    $queryRaw: jest.fn().mockResolvedValue([
      {
        id: GROUP,
        name: 'Tmp',
        enabled_modules: fx.groupModules,
        org_count: BigInt(opts.orgCount ?? 0),
      },
    ]),
  };
  const tenant = {
    runWithTenant: jest.fn((_org: string, fn: (t: unknown) => unknown) =>
      fn(tx),
    ),
  };
  const service = new AdminGroupsService(
    prisma as never,
    tenant as never,
    {} as never,
  );
  return { service, tx, prisma };
}

const ALL = [
  'agenda',
  'comanda',
  'financeiro',
  'comissoes',
  'produtos',
  'pacotes',
  'eventos',
  'contratos',
  'comercial',
];

describe('AdminGroupsService', () => {
  it('exceção igual ao grupo apaga a linha', async () => {
    const { service, tx } = build({
      groupModules: ['comercial'],
      overrides: [{ moduleId: 'comercial', enabled: false }],
    });
    const r = await service.setOrganizationModule(ADMIN, {
      organizationId: ORG,
      moduleId: 'comercial',
      enabled: true,
    });
    expect(r.errors).toEqual([]);
    expect(tx.organizationModuleOverride.deleteMany).toHaveBeenCalled();
    expect(tx.organizationModuleOverride.upsert).not.toHaveBeenCalled();
  });

  it('valor diferente do grupo faz upsert', async () => {
    const { service, tx } = build({ groupModules: [], overrides: [] });
    const r = await service.setOrganizationModule(ADMIN, {
      organizationId: ORG,
      moduleId: 'comercial',
      enabled: true,
    });
    expect(r.errors).toEqual([]);
    expect(tx.organizationModuleOverride.upsert).toHaveBeenCalledTimes(1);
  });

  it('enabled null apaga a exceção', async () => {
    const { service, tx } = build({
      groupModules: [],
      overrides: [{ moduleId: 'comercial', enabled: true }],
    });
    await service.setOrganizationModule(ADMIN, {
      organizationId: ORG,
      moduleId: 'comercial',
      enabled: null,
    });
    expect(tx.organizationModuleOverride.deleteMany).toHaveBeenCalled();
    expect(tx.organizationModuleOverride.upsert).not.toHaveBeenCalled();
  });

  it('ligar dependente com o base desligado recusa', async () => {
    const { service, tx } = build({ groupModules: [], overrides: [] });
    const r = await service.setOrganizationModule(ADMIN, {
      organizationId: ORG,
      moduleId: 'contratos',
      enabled: true,
    });
    expect(r.errors[0].code).toBe('DEPENDENCY_REQUIRED');
    expect(tx.organizationModuleOverride.upsert).not.toHaveBeenCalled();
  });

  it('desligar o base desliga o dependente e lista a cascata', async () => {
    const { service, tx } = build({
      groupModules: ALL,
      overrides: [],
    });
    const r = await service.setOrganizationModule(ADMIN, {
      organizationId: ORG,
      moduleId: 'eventos',
      enabled: false,
    });
    expect(r.errors).toEqual([]);
    expect(r.cascaded).toEqual([{ moduleId: 'contratos', because: 'eventos' }]);
    expect(tx.organizationModuleOverride.upsert).toHaveBeenCalledTimes(2);
    expect(r.effectiveModules).not.toContain('contratos');
  });

  it('nome repetido recusa com GROUP_NAME_TAKEN', async () => {
    const { service } = build(
      { groupModules: [], overrides: [] },
      { clash: true },
    );
    const r = await service.createGroup(ADMIN, {
      name: 'Studio de noivas',
      enabledModules: [],
    });
    expect(r.errors[0].code).toBe('GROUP_NAME_TAKEN');
  });

  it('nome curto ou longo recusa com GROUP_NAME_INVALID', async () => {
    const { service } = build({ groupModules: [], overrides: [] });
    const short = await service.createGroup(ADMIN, {
      name: ' a ',
      enabledModules: [],
    });
    const long = await service.createGroup(ADMIN, {
      name: 'x'.repeat(81),
      enabledModules: [],
    });
    expect(short.errors[0].code).toBe('GROUP_NAME_INVALID');
    expect(long.errors[0].code).toBe('GROUP_NAME_INVALID');
  });

  it('grupo padrão não pode ser excluído', async () => {
    const { service } = build({ groupModules: [], overrides: [] });
    const r = await service.deleteGroup(ADMIN, DEFAULT_GROUP_ID);
    expect(r.errors[0].code).toBe('GROUP_DEFAULT');
  });

  it('grupo com empresas não pode ser excluído', async () => {
    const { service, prisma } = build(
      { groupModules: [], overrides: [] },
      { orgCount: 2 },
    );
    const r = await service.deleteGroup(ADMIN, GROUP);
    expect(r.errors[0].code).toBe('GROUP_IN_USE');
    expect(prisma.companyGroup.delete).not.toHaveBeenCalled();
  });
});
