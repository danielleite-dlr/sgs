/**
 * Regras puras de quem ajusta quem e o quê (D-08, D-09, D-15). Sem I/O.
 *
 * Quick 261209-adm: o ADMIN concede QUALQUER item para qualquer pessoa, inclusive
 * 'profissionais-perfis' para Atendente/Profissional (D-09 passa a valer só para
 * quem não é ADMIN). Quem recebe o item passa a ajustar como o Gerente (D-05).
 */
import type { AccessItemDef } from './access-catalog';
import { LOCKED_ROLES, type ResolvedAccess } from './access-resolve';

export interface AdjustError {
  code:
    | 'ACCESS_TARGET_ADMIN'
    | 'ACCESS_TARGET_ASSISTANT'
    | 'ACCESS_TARGET_FORBIDDEN'
    | 'ACCESS_TARGET_SELF';
  message: string;
}

const ADMIN_LOCK: AdjustError = {
  code: 'ACCESS_TARGET_ADMIN',
  message: 'O Administrador sempre tem todos os acessos.',
};

const ASSISTANT_TARGET_LOCK: AdjustError = {
  code: 'ACCESS_TARGET_ASSISTANT',
  message:
    'Assistente não entra no sistema, então não tem acessos para ajustar.',
};

const FORBIDDEN: AdjustError = {
  code: 'ACCESS_TARGET_FORBIDDEN',
  message: 'Só o Administrador ajusta Gerentes.',
};

const NO_ACCESS_SCREEN: AdjustError = {
  code: 'ACCESS_TARGET_FORBIDDEN',
  message: 'Você não tem o acesso Perfis de acesso.',
};

/**
 * Quem pode ajustar quem: null = permitido.
 *
 * `actorCanManageAccess` é o item 'profissionais-perfis' ligado para o ator —
 * padrão do Admin/Gerente ou ganho por ajuste (D-05: quem ganha o item usa
 * igual ao Gerente). Quem não é ADMIN continua sem mexer em Gerente, no Admin
 * nem em si mesmo (D-08).
 */
export function targetLock(a: {
  actorRole: string;
  actorId: string;
  actorCanManageAccess: boolean;
  targetRole: string;
  targetId: string;
}): AdjustError | null {
  if (!a.actorCanManageAccess) return NO_ACCESS_SCREEN;
  if (a.targetRole === 'ASSISTANT') return ASSISTANT_TARGET_LOCK;
  if (a.targetRole === 'ADMIN') return ADMIN_LOCK;
  if (a.actorRole === 'ADMIN') return null;
  if (a.actorId === a.targetId) {
    return {
      code: 'ACCESS_TARGET_SELF',
      message: 'Ninguém ajusta os próprios acessos.',
    };
  }
  if (a.targetRole === 'ATTENDANT' || a.targetRole === 'PROFESSIONAL') {
    return null;
  }
  return FORBIDDEN;
}

export const NOT_GRANTABLE_MESSAGE =
  'Só o Administrador concede Perfis de acesso.';
export const EXCEEDS_ACTOR_MESSAGE =
  'Você não tem este acesso, então não pode concedê-lo.';

/**
 * Pode inverter o estado atual do item no alvo? Desligar é sempre permitido;
 * ligar exige, para quem não é ADMIN, `grantable` nos papéis travados e o item
 * ligado no próprio ator (D-15). O ADMIN liga qualquer item para qualquer
 * pessoa (D-08): nenhum item fica fora do alcance dele.
 */
export function itemAdjustability(
  actor: ResolvedAccess,
  targetRole: string,
  item: AccessItemDef,
  targetEnabled: boolean,
): { adjustable: boolean; lockReason: string | null } {
  if (targetEnabled) return { adjustable: true, lockReason: null };
  if (actor.roleName === 'ADMIN') return { adjustable: true, lockReason: null };
  if (
    !item.grantable &&
    (LOCKED_ROLES as readonly string[]).includes(targetRole)
  ) {
    return { adjustable: false, lockReason: NOT_GRANTABLE_MESSAGE };
  }
  if (actor.items.get(item.id)?.enabled !== true) {
    return { adjustable: false, lockReason: EXCEEDS_ACTOR_MESSAGE };
  }
  return { adjustable: true, lockReason: null };
}
