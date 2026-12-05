import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

// Ao entrar num salão (ou voltar ao painel) o cache do Apollo é esvaziado antes da
// troca de sessão: senão o `myAccess` da empresa anterior — com os módulos dela —
// aparece primeiro na empresa nova.

const m = vi.hoisted(() => ({
  order: [] as string[],
  clear: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('@/infrastructure/apollo/client', () => ({
  clearClientCache: () => m.clear(),
}));
vi.mock('@/infrastructure/native/device-token.api', () => ({
  unregisterCurrentDeviceToken: () => Promise.resolve(),
}));
vi.mock('@/infrastructure/webpush/web-push-client', () => ({
  unsubscribeWebPush: () => Promise.resolve(),
}));
vi.mock('../api/auth.api', () => ({
  useLogoutMutation: () => [vi.fn().mockResolvedValue({})],
  useRefreshMutation: () => [m.refresh],
}));

import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { useAuth } from '../hooks/useAuth';
import type { AuthPayload } from '../types';

const wrapper = ({ children }: { children: ReactNode }) => (
  <MemoryRouter>{children}</MemoryRouter>
);

const payload = {
  accessToken: 'tok-studio',
  refreshToken: 'ref-studio',
  session: {
    userId: 'admin',
    isPlatformAdmin: true,
    impersonating: true,
    memberships: [
      { memberId: 'm-studio', organizationId: 'org-studio', roleName: 'ADMIN' },
    ],
  },
} as unknown as AuthPayload;

beforeEach(() => {
  vi.clearAllMocks();
  m.order.length = 0;
  m.clear.mockImplementation(async () => {
    m.order.push(`clear:${useAuthStore.getState().organizationId}`);
  });
  useAuthStore.setState({
    accessToken: 'tok-admin',
    refreshToken: 'ref-admin',
    userId: 'admin',
    organizationId: null,
    impersonating: false,
    access: {
      memberId: 'm-clinica',
      roleName: 'ADMIN',
      items: [],
      permissions: [],
      canManageAccess: true,
      enabledModules: ['financeiro'],
    } as never,
  });
});

describe('useAuth — troca de empresa', () => {
  it('enterClient esvazia o cache antes de trocar a sessão e zera o acesso anterior', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    let ok = false;
    await act(async () => {
      ok = await result.current.enterClient(payload);
    });
    expect(ok).toBe(true);
    expect(m.order).toEqual(['clear:null']);
    const st = useAuthStore.getState();
    expect(st.organizationId).toBe('org-studio');
    expect(st.access).toBeNull();
  });

  it('exitClient também esvazia o cache', async () => {
    m.refresh.mockResolvedValue({ data: null });
    useAuthStore.setState({ impersonating: true, organizationId: 'org-studio' });
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(async () => {
      await result.current.exitClient();
    });
    expect(m.clear).toHaveBeenCalledTimes(1);
  });
});
