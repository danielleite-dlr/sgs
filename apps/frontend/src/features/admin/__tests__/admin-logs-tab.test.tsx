import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AdminActivityEntry, AdminSystemEntry } from '../api/admin-logs.api';

let atividade: { total: number; entries: AdminActivityEntry[] } = { total: 0, entries: [] };
let sistema: { total: number; entries: AdminSystemEntry[] } = { total: 0, entries: [] };
let atividadeErro: Error | undefined;
const refetchAtividade = vi.fn();
const filtrosUsados: { atividade: unknown[]; sistema: unknown[] } = { atividade: [], sistema: [] };

vi.mock('../api/admin-logs.api', () => ({
  useAdminActivityLogQuery: (filter: unknown) => {
    filtrosUsados.atividade.push(filter);
    return {
      data: { adminActivityLog: atividade },
      loading: false,
      error: atividadeErro,
      refetch: refetchAtividade,
    };
  },
  useAdminSystemLogQuery: (filter: unknown) => {
    filtrosUsados.sistema.push(filter);
    return {
      data: { adminSystemLog: sistema },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    };
  },
  useAdminActivityActionsQuery: () => ({
    data: { adminActivityActions: ['appointment.create', 'comanda.close'] },
  }),
}));

vi.mock('../api/admin.api', () => ({
  useAdminClientsQuery: () => ({
    data: {
      adminClients: [
        { organizationId: 'org-1', tradeName: 'Studio Jessica' },
        { organizationId: 'org-2', tradeName: 'Salão Dois' },
      ],
    },
  }),
}));

const { AdminLogsTab } = await import('../components/AdminLogsTab');

const ATIVIDADE: AdminActivityEntry = {
  id: 'a1',
  createdAt: new Date(2026, 11, 9, 15, 42).toISOString(),
  organizationId: 'org-1',
  organizationName: 'Studio Jessica',
  actorMemberId: 'm1',
  actorName: 'Bia',
  action: 'comanda.payment.add',
  entityType: 'comanda',
  entityId: 'c-123',
  reason: null,
  metadata: { method: 'pix', amount: '30.00' },
};

const ERRO: AdminSystemEntry = {
  id: 's1',
  createdAt: new Date(2026, 11, 9, 16, 5).toISOString(),
  kind: 'server_error',
  organizationId: 'org-1',
  organizationName: 'Studio Jessica',
  userId: 'u1',
  actorEmail: 'dona@salao.com',
  code: 'INTERNAL',
  operation: 'CloseComanda',
  message: 'Cannot read properties of undefined',
  stack: 'at fecharComanda (dist/comandas.js:1)',
  requestId: 'req-9',
  url: null,
  userAgent: 'Chrome',
  metadata: { path: ['closeComanda'] },
};

const LOGIN: AdminSystemEntry = {
  ...ERRO,
  id: 's2',
  kind: 'auth',
  code: 'LOGIN_WRONG_PASSWORD',
  operation: 'login',
  message: 'Senha incorreta no login.',
  stack: null,
  metadata: {},
};

beforeEach(() => {
  atividade = { total: 0, entries: [] };
  sistema = { total: 0, entries: [] };
  atividadeErro = undefined;
  filtrosUsados.atividade = [];
  filtrosUsados.sistema = [];
  refetchAtividade.mockClear();
});

afterEach(cleanup);

describe('aba Logs do /admin — Atividades', () => {
  it('mostra quando, o que, em qual salão e quem fez', () => {
    atividade = { total: 1, entries: [ATIVIDADE] };
    render(<AdminLogsTab />);
    const linha = screen.getByTestId('log-linha-a1');
    expect(linha).toHaveTextContent('09/12 15:42');
    expect(linha).toHaveTextContent('Pagamento lançado');
    expect(linha).toHaveTextContent('Studio Jessica');
    expect(linha).toHaveTextContent('por Bia');
    expect(screen.getByTestId('log-contagem')).toHaveTextContent('1 de 1');
  });

  it('a linha abre e mostra a entidade, o código cru e os detalhes', async () => {
    atividade = { total: 1, entries: [ATIVIDADE] };
    render(<AdminLogsTab />);
    expect(screen.queryByTestId('log-detalhe-a1')).toBeNull();
    await userEvent.click(screen.getByTestId('log-linha-a1'));
    const detalhe = screen.getByTestId('log-detalhe-a1');
    expect(detalhe).toHaveTextContent('comanda c-123');
    expect(detalhe).toHaveTextContent('comanda.payment.add');
    expect(detalhe).toHaveTextContent('method: pix · amount: 30.00');
  });

  it('período começa em 7 dias e o filtro vai para a consulta', () => {
    render(<AdminLogsTab />);
    const primeiro = filtrosUsados.atividade[0] as { from: string | null; limit: number };
    expect(primeiro.from).not.toBeNull();
    expect(primeiro.limit).toBe(50);
  });

  it('busca vai para a consulta sem espaço sobrando', async () => {
    render(<AdminLogsTab />);
    await userEvent.type(screen.getByTestId('log-filtro-busca'), '  pix  ');
    const ultimo = filtrosUsados.atividade.at(-1) as { search: string | null };
    expect(ultimo.search).toBe('pix');
  });

  it('sem nada no período, diz isso em vez de mostrar tabela vazia', () => {
    render(<AdminLogsTab />);
    expect(screen.getByText('Nenhuma atividade no período escolhido.')).toBeInTheDocument();
    expect(screen.queryByTestId('log-atividades')).toBeNull();
  });

  it('"Carregar mais" só aparece quando há mais que a página', async () => {
    atividade = { total: 1, entries: [ATIVIDADE] };
    const { unmount } = render(<AdminLogsTab />);
    expect(screen.queryByTestId('log-carregar-mais')).toBeNull();
    unmount();

    atividade = { total: 120, entries: [ATIVIDADE] };
    render(<AdminLogsTab />);
    await userEvent.click(screen.getByTestId('log-carregar-mais'));
    const ultimo = filtrosUsados.atividade.at(-1) as { limit: number };
    expect(ultimo.limit).toBe(100);
  });

  it('erro na consulta vira aviso, não tela vazia', () => {
    atividadeErro = new Error('falhou');
    render(<AdminLogsTab />);
    expect(screen.getByText('Não foi possível carregar a atividade.')).toBeInTheDocument();
  });

  it('Atualizar recarrega a consulta', async () => {
    render(<AdminLogsTab />);
    await userEvent.click(screen.getByTestId('log-recarregar'));
    expect(refetchAtividade).toHaveBeenCalled();
  });
});

describe('aba Logs do /admin — Sistema', () => {
  async function abrirSistema() {
    render(<AdminLogsTab />);
    await userEvent.click(screen.getByTestId('log-tab-sistema'));
  }

  it('erro do servidor mostra a mensagem, o salão e abre com stack', async () => {
    sistema = { total: 1, entries: [ERRO] };
    await abrirSistema();
    const linha = screen.getByTestId('log-linha-s1');
    expect(linha).toHaveTextContent('Erro do servidor');
    expect(linha).toHaveTextContent('Cannot read properties of undefined');
    expect(linha).toHaveTextContent('Studio Jessica');

    await userEvent.click(linha);
    const detalhe = screen.getByTestId('log-detalhe-s1');
    expect(detalhe).toHaveTextContent('INTERNAL');
    expect(detalhe).toHaveTextContent('CloseComanda');
    expect(detalhe).toHaveTextContent('at fecharComanda');
  });

  it('evento de login aparece como Acesso', async () => {
    sistema = { total: 1, entries: [LOGIN] };
    await abrirSistema();
    const linha = screen.getByTestId('log-linha-s2');
    expect(linha).toHaveTextContent('Acesso');
    expect(linha).toHaveTextContent('Senha incorreta no login.');
    expect(linha).toHaveTextContent('dona@salao.com');
  });

  it('nada registrado é boa notícia, e a tela diz isso', async () => {
    await abrirSistema();
    expect(
      screen.getByText('Nada registrado no período escolhido — nenhum erro é uma boa notícia.'),
    ).toBeInTheDocument();
  });

  it('o filtro de tipo existe com os três tipos', async () => {
    await abrirSistema();
    expect(screen.getByTestId('log-filtro-tipo')).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('log-filtro-tipo'));
    const lista = await screen.findByRole('listbox');
    expect(within(lista).getByText('Erro do servidor')).toBeInTheDocument();
    expect(within(lista).getByText('Quebra na tela')).toBeInTheDocument();
    expect(within(lista).getByText('Acesso')).toBeInTheDocument();
  });
});
