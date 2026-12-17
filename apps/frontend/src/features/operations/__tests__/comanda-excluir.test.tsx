import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import type { MyAccessData } from '@/features/access/access.api';
import {
  ComandaQuery,
  DeleteComandaMutation,
  type ComandaData,
} from '../api/comandas.api';
import { ComandaPage } from '../pages/ComandaPage';
import { makeComanda } from './comanda-fixtures';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

// quick 261217-exc: excluir comanda aberta (vira cancelada) na tela da comanda.

function withTypenames(c: ComandaData) {
  return {
    __typename: 'Comanda',
    ...c,
    client: { __typename: 'Client', ...c.client },
    discount: null,
    discountHistory: [],
    items: c.items.map((i) => ({
      __typename: 'ComandaItem',
      ...i,
      professional: { __typename: 'Member', ...i.professional },
    })),
    payments: c.payments.map((p) => ({ __typename: 'ComandaPayment', ...p })),
    commissions: c.commissions.map((x) => ({ __typename: 'ComandaCommission', ...x })),
  };
}

function deletePayload(comanda: ComandaData | null, errors: object[] = []) {
  return {
    data: {
      deleteComanda: {
        __typename: 'ComandaPayload',
        comanda: comanda ? withTypenames(comanda) : null,
        errors: errors.map((e) => ({ __typename: 'UserError', field: null, ...e })),
      },
    },
  };
}

function renderPage(comanda: ComandaData, extra: MockedResponse[] = []) {
  const mocks: MockedResponse[] = [
    {
      request: { query: ComandaQuery, variables: { id: 'cm1' } },
      result: { data: { comanda: withTypenames(comanda) } },
    },
    ...extra,
  ];
  return render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter initialEntries={['/comanda/cm1']}>
        <Routes>
          <Route path="/comanda/:id" element={<ComandaPage />} />
          <Route path="/comanda" element={<p>Lista de comandas</p>} />
        </Routes>
      </MemoryRouter>
    </MockedProvider>,
  );
}

const REASON = 'Comanda aberta por engano';

/**
 * myAccess com o item de ação "Excluir comanda" (261217-exc). O botão olha o ITEM, não a
 * união de permissões: Atendente tem comanda.read, então 'fin-comandas' nasce ligado e
 * nunca entregaria comanda.delete.
 */
function accessWith(excluirLigado: boolean): MyAccessData {
  const base = {
    label: 'x',
    group: 'financeiro',
    groupLabel: 'Financeiro',
    defaultEnabled: true,
    source: 'DEFAULT' as const,
    adjustable: true,
    lockReason: null,
  };
  return {
    memberId: 'm1',
    roleName: 'ATTENDANT',
    permissions: ['comanda.read', 'comanda.write', 'comanda.close'],
    canManageAccess: false,
    items: [
      { ...base, id: 'fin-comandas', enabled: true, permissions: ['comanda.read', 'comanda.write', 'comanda.close'] },
      {
        ...base,
        id: 'excluir-comanda',
        enabled: excluirLigado,
        defaultEnabled: false,
        source: excluirLigado ? 'GRANTED' : 'DEFAULT',
        permissions: excluirLigado ? ['comanda.delete'] : [],
      },
    ],
  };
}

const deleteMock = (result: object): MockedResponse => ({
  request: {
    query: DeleteComandaMutation,
    variables: { input: { id: 'cm1', reason: REASON } },
  },
  result,
});

describe('ComandaPage — excluir comanda (261217-exc)', () => {
  beforeEach(() => {
    useAuthStore.setState({
      permissions: ['comanda.read', 'comanda.write', 'comanda.close', 'comanda.delete'],
      access: accessWith(true),
    });
  });
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('sem o item "Excluir comanda" não mostra o botão, mesmo com o item Comandas ligado', async () => {
    useAuthStore.setState({ access: accessWith(false) });
    renderPage(makeComanda());
    await screen.findByTestId('comanda-status');
    expect(screen.queryByTestId('comanda-delete')).not.toBeInTheDocument();
  });

  it('com o item concedido, a atendente vê o botão', async () => {
    useAuthStore.setState({ access: accessWith(true) });
    renderPage(makeComanda());
    expect(await screen.findByTestId('comanda-delete')).toBeInTheDocument();
  });

  it('comanda já fechada não mostra o botão Excluir', async () => {
    renderPage(makeComanda({ status: 'closed', canClose: true, closeError: null }));
    await screen.findByTestId('comanda-status');
    expect(screen.queryByTestId('comanda-delete')).not.toBeInTheDocument();
  });

  it('motivo curto mantém o botão desabilitado', async () => {
    const user = userEvent.setup();
    renderPage(makeComanda());
    await user.click(await screen.findByTestId('comanda-delete'));
    expect(await screen.findByTestId('delete-comanda-submit')).toBeDisabled();
    await user.type(screen.getByTestId('delete-comanda-reason'), 'ab');
    expect(screen.getByTestId('delete-comanda-submit')).toBeDisabled();
    await user.type(screen.getByTestId('delete-comanda-reason'), 'c');
    expect(screen.getByTestId('delete-comanda-submit')).toBeEnabled();
  });

  it('exclui com motivo, avisa e volta para a lista', async () => {
    const user = userEvent.setup();
    renderPage(makeComanda(), [
      deleteMock(deletePayload(makeComanda({ status: 'cancelled' }))),
    ]);
    await user.click(await screen.findByTestId('comanda-delete'));
    await user.type(await screen.findByTestId('delete-comanda-reason'), REASON);
    await user.click(screen.getByTestId('delete-comanda-submit'));

    expect(await screen.findByText('Lista de comandas')).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('Comanda C-2026-001 excluída.');
  });

  it('erro do servidor fica no diálogo e não sai da comanda', async () => {
    const user = userEvent.setup();
    renderPage(makeComanda(), [
      deleteMock(
        deletePayload(null, [
          {
            code: 'COMANDA_HAS_PAYMENTS',
            message: 'Remova os pagamentos da comanda antes de excluir.',
          },
        ]),
      ),
    ]);
    await user.click(await screen.findByTestId('comanda-delete'));
    await user.type(await screen.findByTestId('delete-comanda-reason'), REASON);
    await user.click(screen.getByTestId('delete-comanda-submit'));

    expect(await screen.findByTestId('delete-comanda-error')).toHaveTextContent(
      'Remova os pagamentos da comanda antes de excluir.',
    );
    expect(screen.queryByText('Lista de comandas')).not.toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('o diálogo avisa que o agendamento não iniciado cai junto', async () => {
    const user = userEvent.setup();
    renderPage(makeComanda());
    await user.click(await screen.findByTestId('comanda-delete'));
    expect(
      await screen.findByText(/Agendamento desta comanda que ainda não começou é cancelado junto/),
    ).toBeInTheDocument();
  });

  it('atendimento em andamento volta como erro no diálogo', async () => {
    const user = userEvent.setup();
    renderPage(makeComanda(), [
      deleteMock(
        deletePayload(null, [
          {
            code: 'COMANDA_HAS_ACTIVE_APPOINTMENTS',
            message:
              'Há atendimento em andamento nesta comanda — encerre ou cancele na agenda antes de excluir.',
          },
        ]),
      ),
    ]);
    await user.click(await screen.findByTestId('comanda-delete'));
    await user.type(await screen.findByTestId('delete-comanda-reason'), REASON);
    await user.click(screen.getByTestId('delete-comanda-submit'));

    expect(await screen.findByTestId('delete-comanda-error')).toHaveTextContent(
      'Há atendimento em andamento nesta comanda',
    );
    expect(screen.queryByText('Lista de comandas')).not.toBeInTheDocument();
  });
});
