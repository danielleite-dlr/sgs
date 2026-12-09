import { adminPrisma, appPrisma } from "./setup";
import {
  createPhase10World,
  destroyPhase10World,
  type Phase10World,
} from "./helpers/phase10-fixtures";
import {
  CLINICA_GROUP_ID,
  SALAO_GROUP_ID,
  STUDIO_GROUP_ID,
  clearOrgOverrides,
  setOrgOverride,
} from "./helpers/phase13-fixtures";

const BASICOS = ["comanda", "comissoes", "financeiro", "pacotes", "produtos"];
const STUDIO = [...BASICOS, "comercial", "contratos", "eventos"].sort();
// Fase 14: a clínica de estética ganhou prontuário e anamnese.
const CLINICA = [...BASICOS, "anamnese", "prontuario"].sort();

describe("13 — migração de módulos por grupo (schema)", () => {
  let w: Phase10World;
  let adminId: string;
  let plainId: string;
  const stamp = Date.now();

  beforeAll(async () => {
    w = await createPhase10World("phase13-modschema");
    const u = await adminPrisma.user.create({
      data: {
        email: `phase13-modschema-admin-${stamp}@t.com`,
        fullName: "phase13 modschema admin",
        passwordHash: "x",
        emailVerifiedAt: new Date(),
        isPlatformAdmin: true,
      },
    });
    adminId = u.id;
    const p = await adminPrisma.user.create({
      data: {
        email: `phase13-modschema-plain-${stamp}@t.com`,
        fullName: "phase13 modschema plain",
        passwordHash: "x",
        emailVerifiedAt: new Date(),
      },
    });
    plainId = p.id;
  });

  afterAll(async () => {
    await clearOrgOverrides(w.orgId);
    await clearOrgOverrides(w.otherOrgId);
    await adminPrisma.user.deleteMany({
      where: { id: { in: [adminId, plainId] } },
    });
    await destroyPhase10World(w);
  });

  const modulesOf = async (groupId: string): Promise<string[]> => {
    const rows = await adminPrisma.$queryRaw<{ module_id: string }[]>`
      SELECT module_id FROM company_group_modules WHERE group_id = ${groupId}::uuid ORDER BY module_id`;
    return rows.map((r) => r.module_id);
  };

  it("os 3 grupos semeados existem com ids fixos e a matriz D-09", async () => {
    expect(await modulesOf(STUDIO_GROUP_ID)).toEqual(STUDIO);
    expect(await modulesOf(SALAO_GROUP_ID)).toEqual(BASICOS);
    expect(await modulesOf(CLINICA_GROUP_ID)).toEqual(CLINICA);
    const names = await adminPrisma.$queryRaw<{ id: string; name: string }[]>`
      SELECT id::text, name FROM company_groups
      WHERE id IN (${STUDIO_GROUP_ID}::uuid, ${SALAO_GROUP_ID}::uuid, ${CLINICA_GROUP_ID}::uuid)`;
    const byId = Object.fromEntries(names.map((n) => [n.id, n.name]));
    expect(byId[STUDIO_GROUP_ID]).toBe("Studio de noivas");
    expect(byId[SALAO_GROUP_ID]).toBe("Salão de beleza");
    expect(byId[CLINICA_GROUP_ID]).toBe("Clínica de estética");
  });

  it("toda organização tem group_id e nenhuma ficou fora do Studio (backfill D-10)", async () => {
    const nulls = await adminPrisma.$queryRaw<{ c: bigint }[]>`
      SELECT count(*) AS c FROM organizations WHERE group_id IS NULL`;
    expect(Number(nulls[0].c)).toBe(0);
    const org = await adminPrisma.$queryRaw<{ group_id: string }[]>`
      SELECT group_id::text FROM organizations WHERE id = ${w.orgId}::uuid`;
    expect(org[0].group_id).toBe(STUDIO_GROUP_ID);
  });

  it("INSERT em organizations sem group_id recebe o Studio por DEFAULT", async () => {
    const o = await adminPrisma.organization.create({
      data: {
        legalName: `phase13-modschema-default-${stamp}`,
        tradeName: "default group",
        documentType: "CNPJ",
        documentNumber: String(stamp).padStart(14, "9").slice(-14),
        email: `phase13-modschema-default-${stamp}@t.com`,
        subdomain: `p13ms-${stamp}`,
      },
    });
    try {
      expect(o.groupId).toBe(STUDIO_GROUP_ID);
    } finally {
      await adminPrisma.organization.delete({ where: { id: o.id } });
    }
  });

  const asNonAdmin = (fn: string, args: string) =>
    expect(
      adminPrisma.$queryRawUnsafe(
        `SELECT * FROM ${fn}('${plainId}'::uuid${args})`,
      ),
    ).rejects.toThrow(/42501|not a platform admin/);

  it("funções admin recusam quem não é admin da plataforma (42501)", async () => {
    await asNonAdmin("admin_list_clients", "");
    await asNonAdmin("admin_list_groups", "");
    await asNonAdmin("admin_group_orgs", `, '${STUDIO_GROUP_ID}'::uuid`);
    await asNonAdmin(
      "admin_module_data_counts",
      `, ARRAY['${w.orgId}']::uuid[]`,
    );
  });

  it("funções admin devolvem linhas para admin da plataforma", async () => {
    await setOrgOverride(w.orgId, "comercial", false);

    const clients = await appPrisma.$queryRawUnsafe<
      {
        organization_id: string;
        group_id: string;
        group_name: string;
        module_overrides: unknown;
      }[]
    >(`SELECT * FROM admin_list_clients('${adminId}'::uuid)`);
    const mine = clients.find((c) => c.organization_id === w.orgId)!;
    expect(mine.group_id).toBe(STUDIO_GROUP_ID);
    expect(mine.group_name).toBe("Studio de noivas");
    expect(mine.module_overrides).toEqual([
      { moduleId: "comercial", enabled: false },
    ]);

    const groups = await appPrisma.$queryRawUnsafe<
      { id: string; enabled_modules: string[]; org_count: bigint }[]
    >(`SELECT * FROM admin_list_groups('${adminId}'::uuid)`);
    const studio = groups.find((g) => g.id === STUDIO_GROUP_ID)!;
    expect(studio.enabled_modules).toEqual(STUDIO);
    expect(Number(studio.org_count)).toBeGreaterThanOrEqual(2);

    const orgs = await appPrisma.$queryRawUnsafe<
      { organization_id: string; module_overrides: unknown }[]
    >(
      `SELECT * FROM admin_group_orgs('${adminId}'::uuid, '${STUDIO_GROUP_ID}'::uuid)`,
    );
    expect(
      orgs.find((o) => o.organization_id === w.orgId)?.module_overrides,
    ).toEqual([{ moduleId: "comercial", enabled: false }]);

    const counts = await appPrisma.$queryRawUnsafe<
      { organization_id: string; metric: string }[]
    >(
      `SELECT * FROM admin_module_data_counts('${adminId}'::uuid, ARRAY['${w.orgId}']::uuid[])`,
    );
    expect(Array.isArray(counts)).toBe(true);
  });

  it("desligar módulo não apaga dado: exceção não toca em tabela de módulo", async () => {
    const before = await adminPrisma.$queryRaw<{ c: bigint }[]>`
      SELECT count(*) AS c FROM products WHERE organization_id = ${w.orgId}::uuid`;
    await setOrgOverride(w.orgId, "produtos", false);
    const after = await adminPrisma.$queryRaw<{ c: bigint }[]>`
      SELECT count(*) AS c FROM products WHERE organization_id = ${w.orgId}::uuid`;
    expect(after[0].c).toBe(before[0].c);
  });
});
