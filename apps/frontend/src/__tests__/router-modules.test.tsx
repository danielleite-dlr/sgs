import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AccessRoute } from '@/features/access/AccessRoute';
import { accessWithout } from '@/features/access/__tests__/access-fixture';
import { MODULE_IDS } from '@/features/access/modules';
import { useAuthStore } from '@/infrastructure/stores/auth.store';

// Mesmos mocks do router.test.tsx: importar o router não pode abrir rede.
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

import { PROTECTED_ROUTES } from '@/router';

// Fase 13 (MOD-11): toda tela de módulo fica sob AccessRoute com itens do próprio módulo.
// Módulo desligado = itens ausentes do myAccess = rota leva para o início.
const FINANCEIRO = ['fin-controle', 'fin-previsao', 'fin-despesas-fixas', 'fin-credito'];
const COMERCIAL = [
  'comercial-painel',
  'comercial-leads',
  'comercial-pipeline',
  'comercial-lembretes',
  'comercial-relatorios',
  'comercial-config',
];

/** Prefixo → itens permitidos. A ordem importa: o mais específico primeiro. */
const MODULE_PREFIXES: [string, readonly string[]][] = [
  ['/comanda', ['fin-comandas']],
  ['/financeiro/comissoes', ['fin-comissoes']],
  ['/financeiro/pagamento-profissionais', ['fin-comissoes']],
  ['/financeiro/caixa', ['fin-comandas']],
  ['/financeiro/motivos-desconto', ['fin-comandas']],
  ['/financeiro', FINANCEIRO],
  ['/catalogo/pacotes', ['pacotes-todos']],
  ['/catalogo/produtos', ['produtos-todos']],
  ['/catalogo/comissoes', ['fin-regras-comissao']],
  ['/noivas', ['noivas']],
  ['/contratos', ['contratos']],
  ['/comercial', COMERCIAL],
  // Fase 14 — clínica de estética (mais específico primeiro).
  ['/clinica/anamnese/modelos', ['anamnese-modelos']],
  ['/clinica/anamneses', ['anamnese-fichas']],
  ['/clinica/prontuarios', ['prontuario']],
];

function moduleItemsFor(path: string): readonly string[] | null {
  const hit = MODULE_PREFIXES.find(([p]) => path === p || path.startsWith(`${p}/`));
  return hit ? hit[1] : null;
}

const moduleRoutes = PROTECTED_ROUTES.filter((r) => moduleItemsFor(r.path) !== null);

afterEach(() => useAuthStore.setState({ access: null, accessFresh: false, roleName: null }));

describe('rotas de módulo (fase 13)', () => {
  it('encontra as rotas de módulo (sanidade)', () => {
    expect(moduleRoutes.length).toBeGreaterThanOrEqual(25);
  });

  it.each(moduleRoutes.map((r) => [r.path, r.access] as const))(
    '%s está sob AccessRoute com itens do módulo',
    (path, access) => {
      expect(access && access.length > 0).toBe(true);
      const allowed = moduleItemsFor(path)!;
      for (const id of access ?? []) expect(allowed).toContain(id);
    },
  );

  it('com Contratos desligado, /contratos pela URL leva para o início', () => {
    const contratos = PROTECTED_ROUTES.find((r) => r.path === '/contratos')!;
    const all = ['agenda', 'noivas', 'fin-comandas'];
    useAuthStore.setState({
      roleName: 'MANAGER',
      accessFresh: true,
      access: accessWithout([], all, MODULE_IDS.filter((m) => m !== 'contratos')),
    });
    render(
      <MemoryRouter initialEntries={['/contratos']}>
        <Routes>
          <Route path="/dashboard" element={<div>início</div>} />
          <Route
            path="/contratos"
            element={
              <AccessRoute items={contratos.access ?? []}>
                <div>contratos</div>
              </AccessRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('início')).toBeTruthy();
    expect(screen.queryByText('contratos')).toBeNull();
  });
});
