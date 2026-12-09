/**
 * Resolução do acesso efetivo de uma pessoa (função pura, sem I/O).
 * Padrão do papel + overrides por item (ganho/negação), com Admin intocável.
 */
import {
  ACCESS_GATES,
  ACCESS_ITEMS,
  type AccessGateName,
  type AccessItemDef,
} from './access-catalog';
import { moduleOfPermission, type ModuleId } from '../modules/module-catalog';
import { blockedByModules } from '../modules/module-resolve';

export type AccessSource = 'DEFAULT' | 'GRANTED' | 'DENIED';

export interface ResolvedItem {
  id: string;
  enabled: boolean;
  defaultEnabled: boolean;
  source: AccessSource;
  permissions: ReadonlySet<string>;
  /** Fase 13: item cortado porque o módulo da empresa está desligado (vale para ADMIN). */
  moduleDisabled: boolean;
}

export interface ResolvedAccess {
  roleName: string;
  rolePermissions: ReadonlySet<string>;
  items: ReadonlyMap<string, ResolvedItem>;
  /** rolePermissions ∪ managerPermissions dos itens GANHOS (gates de UI e máscaras). */
  permissions: ReadonlySet<string>;
  /** Módulos efetivos da empresa usados no cálculo. */
  enabledModules: ReadonlySet<ModuleId>;
}

/** Papéis em que item com `grantable: false` só é ligado pelo ADMIN (D-09). */
export const LOCKED_ROLES = ['ATTENDANT', 'PROFESSIONAL'] as const;

export function defaultEnabledFor(
  item: AccessItemDef,
  rolePermissions: ReadonlySet<string>,
): boolean {
  return item.requires.every((p) => rolePermissions.has(p));
}

export function resolveAccess(input: {
  roleName: string;
  rolePermissions: Iterable<string>;
  overrides: ReadonlyArray<{ itemId: string; enabled: boolean }>;
  enabledModules: ReadonlySet<ModuleId>;
}): ResolvedAccess {
  const rolePermissions = new Set<string>(input.rolePermissions);
  const isAdmin = input.roleName === 'ADMIN';

  const overrideById = new Map<string, boolean>();
  for (const o of input.overrides) overrideById.set(o.itemId, o.enabled);

  const items = new Map<string, ResolvedItem>();
  const permissions = new Set<string>(rolePermissions);

  for (const def of ACCESS_ITEMS) {
    if (isAdmin) {
      items.set(def.id, {
        id: def.id,
        enabled: true,
        defaultEnabled: true,
        source: 'DEFAULT',
        permissions: rolePermissions,
        moduleDisabled: false,
      });
      continue;
    }

    const defaultEnabled = defaultEnabledFor(def, rolePermissions);
    // `grantable` é regra de QUEM concede (access-admin-rules), não de resolução:
    // o que o ADMIN gravou vale para todo papel (quick 261209-adm).
    let override = overrideById.get(def.id);
    if (override === defaultEnabled) override = undefined;

    if (override === undefined) {
      items.set(def.id, {
        id: def.id,
        enabled: defaultEnabled,
        defaultEnabled,
        source: 'DEFAULT',
        permissions: defaultEnabled ? rolePermissions : new Set<string>(),
        moduleDisabled: false,
      });
    } else if (override) {
      const granted = new Set<string>([
        ...rolePermissions,
        ...def.managerPermissions,
      ]);
      for (const p of granted) permissions.add(p);
      items.set(def.id, {
        id: def.id,
        enabled: true,
        defaultEnabled,
        source: 'GRANTED',
        permissions: granted,
        moduleDisabled: false,
      });
    } else {
      items.set(def.id, {
        id: def.id,
        enabled: false,
        defaultEnabled,
        source: 'DENIED',
        permissions: new Set<string>(),
        moduleDisabled: false,
      });
    }
  }

  // Fase 13: poda por módulo depois do loop, também para o ADMIN (D-04).
  const blocked = blockedByModules(input.enabledModules);
  const strip = (s: Iterable<string>): Set<string> =>
    new Set([...s].filter((p) => !blocked.permissions.has(p)));
  for (const [id, it] of items) {
    items.set(
      id,
      blocked.items.has(id)
        ? {
            ...it,
            enabled: false,
            defaultEnabled: false,
            permissions: new Set<string>(),
            moduleDisabled: true,
          }
        : { ...it, permissions: strip(it.permissions) },
    );
  }
  return {
    roleName: input.roleName,
    rolePermissions: strip(rolePermissions),
    items,
    permissions: strip(permissions),
    enabledModules: input.enabledModules,
  };
}

/** Une, sem repetição, ids de itens e nomes de porteiros; nomes desconhecidos somem. */
export function expandGates(idsOrGates: readonly string[]): string[] {
  const out = new Set<string>();
  for (const name of idsOrGates) {
    const gate = ACCESS_GATES[name as AccessGateName];
    if (gate) {
      for (const id of gate) out.add(id);
    } else if (ACCESS_ITEMS.some((i) => i.id === name)) {
      out.add(name);
    }
  }
  return [...out];
}

export type AccessCheck =
  | { ok: true }
  | {
      ok: false;
      reason: 'ITEM_DISABLED' | 'MISSING_PERMISSIONS' | 'MODULE_DISABLED';
      missing: string[];
    };

/** Toda permissão faltante pertence a módulo desligado. */
function allFromDisabledModules(
  access: ResolvedAccess,
  missing: readonly string[],
): boolean {
  return (
    missing.length > 0 &&
    missing.every((p) => {
      const m = moduleOfPermission(p);
      return m !== null && !access.enabledModules.has(m);
    })
  );
}

export function checkAccess(
  access: ResolvedAccess,
  gates: readonly string[],
  required: readonly string[],
): AccessCheck {
  if (gates.length === 0) {
    const missing = required.filter((p) => !access.rolePermissions.has(p));
    if (missing.length === 0) return { ok: true };
    return {
      ok: false,
      reason: allFromDisabledModules(access, missing)
        ? 'MODULE_DISABLED'
        : 'MISSING_PERMISSIONS',
      missing,
    };
  }

  const existing = expandGates(gates)
    .map((id) => access.items.get(id))
    .filter((i): i is ResolvedItem => !!i);
  const enabled = existing.filter((i) => i.enabled);

  if (enabled.length === 0) {
    const byModule =
      existing.length > 0 && existing.every((i) => i.moduleDisabled);
    return {
      ok: false,
      reason: byModule ? 'MODULE_DISABLED' : 'ITEM_DISABLED',
      missing: [...required],
    };
  }

  let firstMissing: string[] | null = null;
  for (const item of enabled) {
    const missing = required.filter((p) => !item.permissions.has(p));
    if (missing.length === 0) return { ok: true };
    firstMissing ??= missing;
  }
  const fm = firstMissing ?? [];
  return {
    ok: false,
    reason: allFromDisabledModules(access, fm)
      ? 'MODULE_DISABLED'
      : 'MISSING_PERMISSIONS',
    missing: fm,
  };
}

export function isGranted(access: ResolvedAccess, itemId: string): boolean {
  return access.items.get(itemId)?.source === 'GRANTED';
}

/** Vê custo/margem (PERM-07): package.write OU service.write OU financial.read. */
export function hasCostVisibility(access: ResolvedAccess): boolean {
  const p = access.permissions;
  return (
    p.has('package.write') || p.has('service.write') || p.has('financial.read')
  );
}
