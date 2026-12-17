/**
 * Gates de UI das telas da Fase 3. Espelham ROLE_PERMISSIONS em
 * apps/backend/src/authz/permissions.catalog.ts (somente as permissões usadas
 * pelas telas de operação).
 *
 * Fase 10: a fonte é `myAccess` (permissões efetivas, com os ajustes por
 * pessoa). O espelho por papel abaixo só vale até a primeira leitura, ou se a
 * leitura falhar. Papel desconhecido/ausente não tem permissão alguma.
 */
import { useAuthStore } from '@/infrastructure/stores/auth.store';

const COMANDA_FULL = ['comanda.read', 'comanda.write', 'comanda.close'];
/** Cadastro rápido de cliente no agendamento (CLIENT_WRITE no backend). */
const CLIENT_WRITE = 'client.write';
/** Fase 14 — clínica de estética (prontuário e anamnese). */
const CLINIC_WRITE = [
  'clinical.read',
  'clinical.write',
  'anamnesis.read',
  'anamnesis.write',
];
const CLINIC_FULL = [...CLINIC_WRITE, 'anamnesis.manage'];

const ROLE_OPERATION_PERMISSIONS: Record<string, readonly string[]> = {
  ADMIN: [
    ...COMANDA_FULL,
    CLIENT_WRITE,
    'comanda.reopen',
    // Quick 261217-exc: excluir (cancelar) comanda aberta. O gate real da tela é
    // useItemPermission('excluir-comanda', ...); isto é só o espelho por papel.
    'comanda.delete',
    'credit.read',
    'credit.adjust',
    'financial.read',
    'commissionRecord.read',
    'commission.write',
    'financial.expenseWrite',
    'comanda.discount',
    ...CLINIC_FULL,
  ],
  MANAGER: [
    ...COMANDA_FULL,
    CLIENT_WRITE,
    'comanda.reopen',
    // Quick 261217-exc: excluir (cancelar) comanda aberta. O gate real da tela é
    // useItemPermission('excluir-comanda', ...); isto é só o espelho por papel.
    'comanda.delete',
    'credit.read',
    'credit.adjust',
    'financial.read',
    'commissionRecord.read',
    'financial.expenseWrite',
    // Fase 12.1: fallback por papel; o gate real é useItemPermission('conceder-desconto', ...).
    'comanda.discount',
    ...CLINIC_FULL,
  ],
  ATTENDANT: [...COMANDA_FULL, CLIENT_WRITE, 'credit.read'],
  PROFESSIONAL: [
    'comanda.read',
    'commissionRecord.read',
    // Fase 14: registra a evolução e preenche a ficha, sem editar modelos.
    ...CLINIC_WRITE,
  ],
};

export function roleHasPermission(
  roleName: string | null | undefined,
  permission: string,
): boolean {
  if (roleName == null) return false;
  return ROLE_OPERATION_PERMISSIONS[roleName]?.includes(permission) ?? false;
}

/** Permissão efetiva (myAccess); sem myAccess, cai no espelho por papel. */
export function useHasPermission(permission: string): boolean {
  const access = useAuthStore((s) => s.access);
  const permissions = useAuthStore((s) => s.permissions);
  const roleName = useAuthStore((s) => s.roleName);
  if (access) return access.permissions.includes(permission);
  return permissions.includes(permission) || roleHasPermission(roleName, permission);
}
