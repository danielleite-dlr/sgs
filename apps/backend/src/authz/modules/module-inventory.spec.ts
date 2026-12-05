import { collectOperations } from "../access/access-inventory.helpers";
import { ACCESS_GATES, type AccessGateName } from "../access/access-catalog";
import {
  CORE_ITEM_IDS,
  CORE_PERMISSIONS,
  MODULES,
  moduleOfItem,
  moduleOfPermission,
  type ModuleId,
} from "./module-catalog";

/**
 * Fase 13 — inventário de módulos: toda operação protegida pertence ao Núcleo
 * ou a um módulo. Se surgir permissão/item sem dono, o corte por módulo teria
 * um buraco; este spec quebra antes.
 */
describe("13 — inventário de módulos da API", () => {
  const ops = collectOperations();
  const guarded = ops.filter((o) => o.hasPermission);
  const core = new Set<string>(CORE_PERMISSIONS);

  it("encontra as operações (sanidade do glob)", () => {
    expect(guarded.length).toBeGreaterThanOrEqual(150);
  });

  it("toda permissão exigida é do Núcleo ou de um módulo", () => {
    const orphans = guarded.flatMap((o) =>
      o.permissions
        .filter((perm) => !core.has(perm) && moduleOfPermission(perm) === null)
        .map(
          (perm) =>
            `permissão sem módulo nem Núcleo: ${perm} em ${o.file}#${o.method}`,
        ),
    );
    expect(orphans).toEqual([]);
  });

  it("todo item citado em @RequireAccess (porteiros expandidos) é do Núcleo ou de um módulo", () => {
    const coreItems = new Set(CORE_ITEM_IDS);
    const orphans = ops.flatMap((o) =>
      (o.access ?? [])
        .flatMap((id) =>
          id in ACCESS_GATES ? [...ACCESS_GATES[id as AccessGateName]] : [id],
        )
        .filter((id) => !coreItems.has(id) && moduleOfItem(id) === null)
        .map(
          (id) => `item sem módulo nem Núcleo: ${id} em ${o.file}#${o.method}`,
        ),
    );
    expect(orphans).toEqual([]);
  });

  it.each(MODULES.map((m) => [m.id] as [ModuleId]))(
    "o módulo %s tem ao menos uma operação que exige permissão dele",
    (id) => {
      const owned = guarded.filter((o) =>
        o.permissions.some((perm) => moduleOfPermission(perm) === id),
      );
      expect(owned.length).toBeGreaterThanOrEqual(1);
    },
  );
});
