import type { TenantPrismaClient } from '../../database/types';
import { effectiveModules } from './module-resolve';
import type { ModuleId } from './module-catalog';

/** Módulos efetivos da org do tenant atual (grupo + exceções + dependências). Sem cache (D-19). Erro propaga (fail-closed). */
export async function loadEnabledModulesTx(
  tx: TenantPrismaClient,
): Promise<ReadonlySet<ModuleId>> {
  const rows = await tx.$queryRaw<
    { module_id: string; source: string; enabled: boolean }[]
  >`
    SELECT gm.module_id, 'group' AS source, true AS enabled
      FROM organizations o JOIN company_group_modules gm ON gm.group_id = o.group_id
     WHERE o.id = nullif(current_setting('app.current_organization', true), '')::uuid
    UNION ALL
    SELECT module_id, 'override' AS source, enabled FROM organization_module_overrides`;
  return effectiveModules(
    rows.filter((r) => r.source === 'group').map((r) => r.module_id),
    rows
      .filter((r) => r.source === 'override')
      .map((r) => ({ moduleId: r.module_id, enabled: r.enabled })),
  );
}

export async function assertModuleEnabledTx(
  tx: TenantPrismaClient,
  id: ModuleId,
  onOff: () => Error,
): Promise<ReadonlySet<ModuleId>> {
  const mods = await loadEnabledModulesTx(tx);
  if (!mods.has(id)) throw onOff();
  return mods;
}
