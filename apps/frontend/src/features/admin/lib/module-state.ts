/**
 * Fase 13 — regras de tela dos módulos (puras). Espelham as do servidor
 * (apps/backend/src/authz/modules/module-resolve.ts): o servidor sempre revalida,
 * aqui é só para a tela reagir antes de gravar. Ids, rótulos e dependências vêm
 * de `adminModules`; a ordem é a do catálogo.
 */
export interface ModuleInfo {
  id: string;
  label: string;
  requires: readonly string[];
}

export type ToggleResult = { next: string[]; cascaded: string[] } | { blocked: string };

function ordered(ids: ReadonlySet<string>, modules: readonly ModuleInfo[]): string[] {
  return modules.filter((m) => ids.has(m.id)).map((m) => m.id);
}

function labelOf(id: string, modules: readonly ModuleInfo[]): string {
  return modules.find((m) => m.id === id)?.label ?? id;
}

/** Tira, até estabilizar, todo módulo cujo módulo base não está ligado. */
export function closeModules(ids: readonly string[], modules: readonly ModuleInfo[]): string[] {
  const set = new Set(ids.filter((id) => modules.some((m) => m.id === id)));
  let changed = true;
  while (changed) {
    changed = false;
    for (const m of modules) {
      if (set.has(m.id) && m.requires.some((r) => !set.has(r))) {
        set.delete(m.id);
        changed = true;
      }
    }
  }
  return ordered(set, modules);
}

/**
 * Liga ou desliga um módulo. Desligar derruba os dependentes (cascata); ligar com o
 * base desligado é recusado com a mesma frase do servidor.
 */
export function toggleModule(
  current: readonly string[],
  id: string,
  on: boolean,
  modules: readonly ModuleInfo[],
): ToggleResult {
  const set = new Set(current);
  if (on) {
    const def = modules.find((m) => m.id === id);
    const missing = def?.requires.find((r) => !set.has(r));
    if (missing) {
      return {
        blocked: `Ligue ${labelOf(missing, modules)} antes de ligar ${labelOf(id, modules)}.`,
      };
    }
    set.add(id);
    return { next: ordered(set, modules), cascaded: [] };
  }
  set.delete(id);
  const next = closeModules([...set], modules);
  const cascaded = current.filter((m) => m !== id && !next.includes(m));
  return { next, cascaded: ordered(new Set(cascaded), modules) };
}

/** O estado do módulo na empresa difere do grupo? */
export function isException(
  groupModules: readonly string[],
  effective: readonly string[],
  id: string,
): boolean {
  return groupModules.includes(id) !== effective.includes(id);
}

/** Motivo para o liga/desliga ficar travado (base desligado), ou null. */
export function dependentDisabledReason(
  id: string,
  current: readonly string[],
  modules: readonly ModuleInfo[],
): string | null {
  const def = modules.find((m) => m.id === id);
  const missing = def?.requires.find((r) => !current.includes(r));
  return missing ? `Ligue ${labelOf(missing, modules)} antes.` : null;
}

/** Frase da cascata para a tela. */
export function cascadeMessage(
  cascaded: readonly string[],
  because: string,
  modules: readonly ModuleInfo[],
): string | null {
  if (cascaded.length === 0) return null;
  const names = cascaded.map((id) => labelOf(id, modules));
  const last = names[names.length - 1];
  const list = names.length === 1 ? last : `${names.slice(0, -1).join(', ')} e ${last}`;
  const verb = names.length === 1 ? 'foi desligado' : 'foram desligados';
  return `${list} também ${verb} porque depende de ${labelOf(because, modules)}.`;
}
