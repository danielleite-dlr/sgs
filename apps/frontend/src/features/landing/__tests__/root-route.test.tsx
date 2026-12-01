import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { MockedProvider } from '@apollo/client/testing';
import '@/infrastructure/i18n';

vi.mock('@/infrastructure/apollo/client', () => ({
  apolloClient: {
    query: vi.fn(),
    mutate: vi.fn(),
    watchQuery: vi.fn(() => ({ subscribe: vi.fn() })),
  },
  createApolloClient: vi.fn(),
}));

vi.mock('@/features/auth/api/auth.api', () => ({
  useLogoutMutation: () => [vi.fn(), { loading: false }],
  useLoginMutation: () => [vi.fn(), { loading: false }],
  useRefreshMutation: () => [vi.fn(), { loading: false }],
  useResendVerificationMutation: () => [vi.fn(), { loading: false }],
  useVerifyEmailMutation: () => [vi.fn(), { loading: false }],
  useAcceptInvitationMutation: () => [vi.fn(), { loading: false }],
}));

import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { router as appRouter } from '@/router';
import { isInstalledApp } from '../is-app-shell';

const H1 = { level: 1, name: /Agenda, comanda e caixa do seu studio/ } as const;

function logOut() {
  useAuthStore.setState({ accessToken: null, userId: null });
}

async function renderAt(path: string) {
  const r = createMemoryRouter(appRouter.routes, { initialEntries: [path] });
  const view = render(
    <MockedProvider mocks={[]}>
      <RouterProvider router={r} />
    </MockedProvider>,
  );
  return { r, view };
}

describe('RootRoute (/)', () => {
  beforeEach(() => {
    logOut();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'standalone');
    // jsdom não define matchMedia: remover o que o teste colocou.
    Reflect.deleteProperty(window, 'matchMedia');
    logOut();
  });

  it('visitante sem login vê a landing', async () => {
    const { r, view } = await renderAt('/');
    try {
      expect(await screen.findByRole('heading', H1)).toBeInTheDocument();
      expect(r.state.location.pathname).toBe('/');
    } finally {
      view.unmount();
      r.dispose();
    }
  });

  it('autenticado vai para HOME_PATH', async () => {
    useAuthStore.setState({ accessToken: 'tok', userId: 'user-1' });
    const { r, view } = await renderAt('/');
    try {
      await waitFor(() => expect(r.state.location.pathname).not.toBe('/'));
      expect(screen.queryByRole('heading', H1)).toBeNull();
    } finally {
      view.unmount();
      r.dispose();
    }
  });

  it('app Android (UA GestorBeautyApp) sem login sai da landing', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 GestorBeautyApp/1');
    const { r, view } = await renderAt('/');
    try {
      await waitFor(() => expect(r.state.location.pathname).not.toBe('/'));
      expect(screen.queryByRole('heading', H1)).toBeNull();
    } finally {
      view.unmount();
      r.dispose();
    }
  });

  it('PWA standalone (display-mode) sem login sai da landing', async () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener() {},
      removeEventListener() {},
    });
    const { r, view } = await renderAt('/');
    try {
      await waitFor(() => expect(r.state.location.pathname).not.toBe('/'));
      expect(screen.queryByRole('heading', H1)).toBeNull();
    } finally {
      view.unmount();
      r.dispose();
    }
  });

  it('PWA no iOS (navigator.standalone) sem login sai da landing', async () => {
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    const { r, view } = await renderAt('/');
    try {
      await waitFor(() => expect(r.state.location.pathname).not.toBe('/'));
      expect(screen.queryByRole('heading', H1)).toBeNull();
    } finally {
      view.unmount();
      r.dispose();
    }
  });
});

describe('isInstalledApp', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, 'matchMedia');
  });

  it('não quebra sem window.matchMedia e devolve false no navegador comum', () => {
    Reflect.deleteProperty(window, 'matchMedia');
    expect(typeof window.matchMedia).toBe('undefined');
    expect(isInstalledApp()).toBe(false);
  });

  it('devolve false quando matchMedia lança', () => {
    window.matchMedia = vi.fn().mockImplementation(() => {
      throw new Error('boom');
    });
    expect(isInstalledApp()).toBe(false);
  });
});
