import type { Prisma } from "@prisma/client";
import { appPrisma } from "./setup";
import {
  createPhase10World,
  destroyPhase10World,
  type Phase10World,
} from "./helpers/phase10-fixtures";
import { clearOrgOverrides, setOrgOverride } from "./helpers/phase13-fixtures";

describe("13 — RLS de organization_module_overrides", () => {
  let w: Phase10World;

  beforeAll(async () => {
    w = await createPhase10World("phase13-rls");
  });
  afterAll(async () => {
    await clearOrgOverrides(w.orgId);
    await clearOrgOverrides(w.otherOrgId);
    await destroyPhase10World(w);
  });

  const inTenant = <T>(
    orgId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> =>
    appPrisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        `SELECT set_config('app.current_organization', '${orgId}', true)`,
      );
      return fn(tx);
    });

  const countFor = (orgId: string, target: string) =>
    inTenant(orgId, async (tx) => {
      const rows = await tx.$queryRawUnsafe<{ c: bigint }[]>(
        `SELECT count(*) AS c FROM organization_module_overrides WHERE organization_id = '${target}'::uuid`,
      );
      return Number(rows[0].c);
    });

  it("sgs_app grava exceção da própria org e a org B não lê nem grava na A", async () => {
    await inTenant(w.orgId, (tx) =>
      tx.$executeRawUnsafe(
        `INSERT INTO organization_module_overrides (organization_id, module_id, enabled)
         VALUES ('${w.orgId}'::uuid, 'comercial', false)`,
      ),
    );
    expect(await countFor(w.orgId, w.orgId)).toBe(1);
    expect(await countFor(w.otherOrgId, w.orgId)).toBe(0);

    await expect(
      inTenant(w.otherOrgId, (tx) =>
        tx.$executeRawUnsafe(
          `INSERT INTO organization_module_overrides (organization_id, module_id, enabled)
           VALUES ('${w.orgId}'::uuid, 'contratos', false)`,
        ),
      ),
    ).rejects.toThrow();

    // org B também não consegue alterar nem apagar a exceção da A
    await inTenant(w.otherOrgId, async (tx) => {
      await tx.$executeRawUnsafe(
        `UPDATE organization_module_overrides SET enabled = true WHERE organization_id = '${w.orgId}'::uuid`,
      );
      await tx.$executeRawUnsafe(
        `DELETE FROM organization_module_overrides WHERE organization_id = '${w.orgId}'::uuid`,
      );
    });
    expect(await countFor(w.orgId, w.orgId)).toBe(1);
  });

  it("sem tenant, sgs_app não vê exceções nem organizations; grupos são legíveis", async () => {
    await setOrgOverride(w.otherOrgId, "eventos", false);
    const ov = await appPrisma.$queryRawUnsafe<{ c: bigint }[]>(
      `SELECT count(*) AS c FROM organization_module_overrides`,
    );
    expect(Number(ov[0].c)).toBe(0);
    const orgs = await appPrisma.$queryRawUnsafe<{ c: bigint }[]>(
      `SELECT count(*) AS c FROM organizations`,
    );
    expect(Number(orgs[0].c)).toBe(0);
    const mods = await appPrisma.$queryRawUnsafe<{ c: bigint }[]>(
      `SELECT count(*) AS c FROM company_group_modules`,
    );
    expect(Number(mods[0].c)).toBeGreaterThanOrEqual(18);
  });
});
