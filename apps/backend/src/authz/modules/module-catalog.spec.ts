import { readFileSync } from "fs";
import * as path from "path";
import {
  ACCESS_ITEMS,
  DERIVED_MENU_IDS,
  PLACEHOLDER_MENU_IDS,
} from "../access/access-catalog";
import { PERMISSIONS } from "../permissions.catalog";
import {
  CORE_ITEM_IDS,
  CORE_PERMISSIONS,
  MODULES,
  MODULE_IDS,
  UNOWNED_PLACEHOLDERS,
  isModuleId,
  moduleOfItem,
  moduleOfPermission,
} from "./module-catalog";

const MENU_CONFIG = path.resolve(
  __dirname,
  "../../../../frontend/src/components/layout/menu-config.ts",
);

function leafIdsFromMenu(): string[] {
  const src = readFileSync(MENU_CONFIG, "utf8");
  const re = /id:\s*'([^']+)'([\s\S]*?)(?=\bid:\s*'|$)/g;
  const leaves: string[] = [];
  for (const m of src.matchAll(re)) {
    const own = m[2].split(/children:/)[0];
    if (/\bto:\s*'/.test(own)) leaves.push(m[1]);
  }
  return leaves;
}

function owners(
  list: (m: (typeof MODULES)[number]) => readonly string[],
  id: string,
) {
  return MODULES.filter((m) => list(m).includes(id)).map((m) => m.id);
}

describe("13 — catálogo de módulos", () => {
  it("tem exatamente 10 ids estáveis na ordem esperada", () => {
    expect([...MODULE_IDS]).toEqual([
      "comanda",
      "financeiro",
      "comissoes",
      "produtos",
      "pacotes",
      "eventos",
      "contratos",
      "comercial",
      "prontuario",
      "anamnese",
    ]);
    expect(MODULES.map((m) => m.id)).toEqual([...MODULE_IDS]);
  });

  it("todo item de ACCESS_ITEMS pertence a exatamente um módulo ou ao Núcleo", () => {
    for (const item of ACCESS_ITEMS) {
      const own = owners((m) => m.items, item.id);
      const core = CORE_ITEM_IDS.includes(item.id);
      expect(own.length + (core ? 1 : 0)).toBe(1);
      if (own.length + (core ? 1 : 0) !== 1) {
        throw new Error(`item sem módulo nem Núcleo: ${item.id}`);
      }
    }
    for (const id of CORE_ITEM_IDS) {
      expect(ACCESS_ITEMS.map((i) => i.id)).toContain(id);
    }
  });

  it("todo placeholder pertence a exatamente um módulo ou a UNOWNED_PLACEHOLDERS", () => {
    for (const id of PLACEHOLDER_MENU_IDS) {
      const n =
        owners((m) => m.placeholderMenuIds, id).length +
        (UNOWNED_PLACEHOLDERS.includes(id) ? 1 : 0);
      if (n !== 1) throw new Error(`placeholder sem dono único: ${id}`);
    }
  });

  it("toda folha derivada pertence a exatamente um módulo", () => {
    for (const id of DERIVED_MENU_IDS) {
      expect(owners((m) => m.derivedMenuIds, id)).toHaveLength(1);
    }
  });

  it("toda permissão pertence a exatamente um módulo ou ao Núcleo", () => {
    for (const p of Object.values(PERMISSIONS)) {
      const n =
        owners((m) => m.permissions as readonly string[], p).length +
        ((CORE_PERMISSIONS as readonly string[]).includes(p) ? 1 : 0);
      if (n !== 1) throw new Error(`permissão sem módulo nem Núcleo: ${p}`);
    }
  });

  it("toda folha do menu (exceto home) tem dono", () => {
    for (const id of leafIdsFromMenu()) {
      if (id === "home") continue;
      const known =
        CORE_ITEM_IDS.includes(id) ||
        UNOWNED_PLACEHOLDERS.includes(id) ||
        moduleOfItem(id) !== null;
      if (!known) throw new Error(`folha do menu sem dono: ${id}`);
    }
  });

  it("dependências: contratos→eventos, comissoes→comanda, anamnese→prontuario, sem ciclo", () => {
    const req = (id: string) => MODULES.find((m) => m.id === id)!.requires;
    expect(req("contratos")).toEqual(["eventos"]);
    expect(req("comissoes")).toEqual(["comanda"]);
    expect(req("anamnese")).toEqual(["prontuario"]);
    for (const m of MODULES) {
      for (const r of m.requires) {
        expect(isModuleId(r)).toBe(true);
        expect(MODULES.find((x) => x.id === r)!.requires).not.toContain(m.id);
      }
      if (!["contratos", "comissoes", "anamnese"].includes(m.id))
        expect(m.requires).toEqual([]);
    }
  });

  it("moduleOfItem / moduleOfPermission", () => {
    expect(moduleOfItem("fin-credito")).toBe("financeiro");
    expect(moduleOfItem("agenda")).toBeNull();
    expect(moduleOfPermission("contract.read")).toBe("contratos");
    expect(moduleOfPermission("client.read")).toBeNull();
  });
});
