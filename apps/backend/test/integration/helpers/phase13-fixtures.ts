import { randomUUID } from "crypto";
import { adminPrisma } from "../setup";

// Fase 13: os testes mudam os módulos de UMA org de teste por exceção
// (organization_module_overrides). Os 3 grupos semeados pela migração são
// compartilhados entre suítes e NUNCA são alterados por teste; quando um teste
// precisa de outra matriz, usa createTempGroup/deleteTempGroup.
// Atenção: organization_module_overrides referencia organizations sem CASCADE;
// chame clearOrgOverrides(orgId) antes de destruir o mundo de teste.

export const STUDIO_GROUP_ID = "01940000-0013-7000-8000-000000000001";
export const SALAO_GROUP_ID = "01940000-0013-7000-8000-000000000002";
export const CLINICA_GROUP_ID = "01940000-0013-7000-8000-000000000003";

/** enabled null = remove a exceção. */
export async function setOrgOverride(
  orgId: string,
  moduleId: string,
  enabled: boolean | null,
): Promise<void> {
  if (enabled === null) {
    await adminPrisma.$executeRaw`
      DELETE FROM organization_module_overrides
      WHERE organization_id = ${orgId}::uuid AND module_id = ${moduleId}`;
    return;
  }
  await adminPrisma.$executeRaw`
    INSERT INTO organization_module_overrides (organization_id, module_id, enabled)
    VALUES (${orgId}::uuid, ${moduleId}, ${enabled})
    ON CONFLICT (organization_id, module_id)
    DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now()`;
}

/** Atalho: grava exceção enabled=false para cada módulo. */
export async function setOrgModulesOff(
  orgId: string,
  moduleIds: readonly string[],
): Promise<void> {
  for (const moduleId of moduleIds)
    await setOrgOverride(orgId, moduleId, false);
}

export async function clearOrgOverrides(orgId: string): Promise<void> {
  await adminPrisma.$executeRaw`
    DELETE FROM organization_module_overrides WHERE organization_id = ${orgId}::uuid`;
}

export async function setOrgGroup(
  orgId: string,
  groupId: string,
): Promise<void> {
  await adminPrisma.$executeRaw`
    UPDATE organizations SET group_id = ${groupId}::uuid WHERE id = ${orgId}::uuid`;
}

/** Grupo temporário com nome único `${prefix} grupo`; NUNCA alterar os 3 grupos semeados em teste. */
export async function createTempGroup(
  prefix: string,
  modules: readonly string[],
): Promise<string> {
  const id = randomUUID();
  const name = `${prefix} grupo`;
  await adminPrisma.$executeRaw`DELETE FROM company_groups WHERE lower(name) = lower(${name})`;
  await adminPrisma.$executeRaw`INSERT INTO company_groups (id, name) VALUES (${id}::uuid, ${name})`;
  for (const moduleId of modules) {
    await adminPrisma.$executeRaw`
      INSERT INTO company_group_modules (group_id, module_id) VALUES (${id}::uuid, ${moduleId})`;
  }
  return id;
}

/** Move orgs do grupo temporário de volta ao Studio e apaga o grupo. */
export async function deleteTempGroup(groupId: string): Promise<void> {
  await adminPrisma.$executeRaw`
    UPDATE organizations SET group_id = ${STUDIO_GROUP_ID}::uuid WHERE group_id = ${groupId}::uuid`;
  await adminPrisma.$executeRaw`DELETE FROM company_groups WHERE id = ${groupId}::uuid`;
}
