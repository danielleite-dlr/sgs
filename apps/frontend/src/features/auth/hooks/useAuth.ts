import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { unregisterCurrentDeviceToken } from '@/infrastructure/native/device-token.api';
import { unsubscribeWebPush } from '@/infrastructure/webpush/web-push-client';
import { clearClientCache } from '@/infrastructure/apollo/client';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import type { AuthSession as StoredSession } from '@/infrastructure/stores/auth.store';
import { useLogoutMutation, useRefreshMutation } from '../api/auth.api';
import type { AuthPayload } from '../types';

/** Teto de espera da limpeza do logout antes de encerrar a sessão local. */
export const LOGOUT_CLEANUP_TIMEOUT_MS = 3000;

function toStoredSession(payload: AuthPayload): StoredSession | null {
  if (!payload.accessToken || !payload.session) return null;
  const m = payload.session.memberships[0];
  return {
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken ?? null,
    userId: payload.session.userId,
    memberId: m?.memberId ?? null,
    organizationId: m?.organizationId ?? null,
    roleName: m?.roleName ?? null,
    isPlatformAdmin: payload.session.isPlatformAdmin ?? false,
    isPlatformMaster: payload.session.isPlatformMaster ?? false,
    canAccessClientOrgs: payload.session.canAccessClientOrgs ?? false,
    mustChangePassword: payload.session.mustChangePassword ?? false,
    impersonating: payload.session.impersonating ?? false,
    organizationName: m?.organizationName ?? null,
    fullName: payload.session.fullName ?? null,
    // permissions populated by /me query later or derived from memberships
    permissions: [],
  };
}

export function useAuth() {
  const setSession = useAuthStore((s) => s.setSession);
  const clearSession = useAuthStore((s) => s.clearSession);
  const enterImpersonation = useAuthStore((s) => s.enterImpersonation);
  const takePlatformStash = useAuthStore((s) => s.takePlatformStash);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const impersonating = useAuthStore((s) => s.impersonating);
  const navigate = useNavigate();
  const [logoutMutation] = useLogoutMutation();
  const [refreshSession] = useRefreshMutation();

  const applyAuthPayload = useCallback(
    (payload: AuthPayload): boolean => {
      const session = toStoredSession(payload);
      if (!session) return false;
      setSession(session);
      return true;
    },
    [setSession],
  );

  /** Entra no salão do cliente guardando a sessão de plataforma para a volta. */
  const enterClient = useCallback(
    async (payload: AuthPayload): Promise<boolean> => {
      const session = toStoredSession(payload);
      if (!session) return false;
      // O cache ainda guarda a empresa anterior (módulos, listas): esvazia antes de entrar.
      await clearClientCache();
      enterImpersonation(session);
      return true;
    },
    [enterImpersonation],
  );

  /**
   * Volta do salão para o painel.
   *
   * O access token de plataforma guardado dura 15 minutos e o admin costuma
   * passar mais tempo que isso dentro do cliente, então a volta renova pelo
   * refresh token em vez de restaurar um token provavelmente vencido. Se a
   * renovação falhar, o jeito é logar de novo.
   */
  const exitClient = useCallback(async () => {
    const stash = takePlatformStash();
    await clearClientCache();
    if (!stash?.refreshToken) {
      clearSession();
      navigate('/login', { replace: true });
      return;
    }

    try {
      const res = await refreshSession({
        variables: { input: { refreshToken: stash.refreshToken } },
      });
      const payload = res.data?.refreshSession;
      if (payload?.accessToken && applyAuthPayload(payload)) {
        navigate('/admin', { replace: true });
        return;
      }
    } catch {
      // cai no fallback abaixo
    }

    clearSession();
    navigate('/login', { replace: true });
  }, [takePlatformStash, refreshSession, applyAuthPayload, clearSession, navigate]);

  const logout = useCallback(async () => {
    // Sair pelo menu do salão enquanto se está dentro de um cliente não deve
    // derrubar a sessão de plataforma: volta para o painel, que é o que o
    // admin quer em 100% dos casos.
    if (impersonating) {
      await exitClient();
      return;
    }

    // Limpeza no servidor e no aparelho, na ordem de sempre. Teto de tempo: com rede
    // lenta ou uma requisição empacada, o botão Sair ficava parado e só o F5 saía
    // (quick 261126-fgp). Passado o teto, a sessão local é encerrada assim mesmo.
    const cleanup = (async () => {
      // Fase 7: o aparelho deixa de receber push desta usuária. Sem rede/erro, segue o logout.
      await unregisterCurrentDeviceToken().catch(() => {});
      // Fase 8: no iPhone a inscrição também é cancelada no aparelho (D-06). No Android é no-op.
      await unsubscribeWebPush().catch(() => {});

      if (refreshToken) {
        await logoutMutation({
          variables: { input: { refreshToken } },
        }).catch(() => {
          // ignore logout errors — always clear local session
        });
      }
    })();
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      cleanup,
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, LOGOUT_CLEANUP_TIMEOUT_MS);
      }),
    ]);
    clearTimeout(timer);
    await clearClientCache();
    clearSession();
    navigate('/login', { replace: true });
  }, [impersonating, exitClient, refreshToken, logoutMutation, clearSession, navigate]);

  return { applyAuthPayload, enterClient, exitClient, logout };
}
