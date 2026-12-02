import {
  MODULES,
  MODULE_BY_ID,
  MODULE_IDS,
  isModuleId,
  moduleLabel,
  type ModuleId,
} from "./module-catalog";

export interface ModuleOverride {
  moduleId: string;
  enabled: boolean;
}

function ordered(set: ReadonlySet<ModuleId>): ModuleId[] {
  return MODULE_IDS.filter((id) => set.has(id));
}

/** D-07 por ponto fixo: remove todo módulo cujo requires não está no conjunto. */
export function closeModules(set: Iterable<string>): Set<ModuleId> {
  const current = new Set<ModuleId>();
  for (const id of set) if (isModuleId(id)) current.add(id);
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of [...current]) {
      const def = MODULE_BY_ID.get(id)!;
      if (def.requires.some((r) => !current.has(r))) {
        current.delete(id);
        changed = true;
      }
    }
  }
  return new Set(ordered(current));
}

/** D-01: grupo ∪ exceções ligadas − exceções desligadas; ids desconhecidos ignorados; depois closeModules. */
export function effectiveModules(
  groupModules: Iterable<string>,
  overrides: ReadonlyArray<ModuleOverride>,
): ReadonlySet<ModuleId> {
  const set = new Set<string>();
  for (const id of groupModules) if (isModuleId(id)) set.add(id);
  // Último override do mesmo módulo vence.
  const last = new Map<string, boolean>();
  for (const o of overrides)
    if (isModuleId(o.moduleId)) last.set(o.moduleId, o.enabled);
  for (const [id, enabled] of last) {
    if (enabled) set.add(id);
    else set.delete(id);
  }
  return closeModules(set);
}

/** Módulos que dependem diretamente de `id` (D-07). */
export function dependentsOf(id: ModuleId): ModuleId[] {
  return MODULES.filter((m) => m.requires.includes(id)).map((m) => m.id);
}

export type ModuleChangeResult =
  | {
      ok: true;
      next: Set<ModuleId>;
      turningOff: ModuleId[];
      turningOn: ModuleId[];
      cascaded: { moduleId: ModuleId; because: ModuleId }[];
    }
  | {
      ok: false;
      error: {
        code: "DEPENDENCY_REQUIRED";
        moduleId: ModuleId;
        requires: ModuleId;
        message: string;
      };
    };

/**
 * Mudança pedida pelo admin (grupo ou empresa), D-07:
 * - dependente pedido sem o base: se o base estava ligado em `prev` (está sendo
 *   desligado agora) o dependente sai junto e entra em `cascaded`; se o base já
 *   estava desligado, erro DEPENDENCY_REQUIRED.
 */
export function applyModuleChange(
  prev: Iterable<string>,
  desired: Iterable<string>,
): ModuleChangeResult {
  const prevSet = new Set<ModuleId>();
  for (const id of prev) if (isModuleId(id)) prevSet.add(id);
  const next = new Set<ModuleId>();
  for (const id of desired) if (isModuleId(id)) next.add(id);

  const cascaded: { moduleId: ModuleId; because: ModuleId }[] = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of MODULE_IDS) {
      if (!next.has(id)) continue;
      const def = MODULE_BY_ID.get(id)!;
      for (const base of def.requires) {
        if (next.has(base)) continue;
        if (prevSet.has(base)) {
          next.delete(id);
          cascaded.push({ moduleId: id, because: base });
          changed = true;
          break;
        }
        return {
          ok: false,
          error: {
            code: "DEPENDENCY_REQUIRED",
            moduleId: id,
            requires: base,
            message: `Ligue ${moduleLabel(base)} antes de ligar ${moduleLabel(id)}.`,
          },
        };
      }
    }
  }

  return {
    ok: true,
    next: new Set(ordered(next)),
    turningOff: MODULE_IDS.filter((id) => prevSet.has(id) && !next.has(id)),
    turningOn: MODULE_IDS.filter((id) => !prevSet.has(id) && next.has(id)),
    cascaded,
  };
}

/** Itens e permissões cortados pelos módulos DESLIGADOS (os que não estão em `enabled`). */
export function blockedByModules(enabled: ReadonlySet<string>): {
  items: ReadonlySet<string>;
  permissions: ReadonlySet<string>;
  disabled: ModuleId[];
} {
  const items = new Set<string>();
  const permissions = new Set<string>();
  const disabled: ModuleId[] = [];
  for (const m of MODULES) {
    if (enabled.has(m.id)) continue;
    disabled.push(m.id);
    for (const i of m.items) items.add(i);
    for (const i of m.placeholderMenuIds) items.add(i);
    for (const i of m.derivedMenuIds) items.add(i);
    for (const p of m.permissions) permissions.add(p);
  }
  return { items, permissions, disabled };
}
