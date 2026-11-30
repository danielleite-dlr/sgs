import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import {
  ComandaQuery,
  RemoveComandaDiscountMutation,
  SetComandaDiscountMutation,
  type ComandaData,
  type ComandaDiscountEventData,
  type ComandaItemData,
} from '../api/comandas.api';
import { ComandaPage } from '../pages/ComandaPage';
import { makeComanda } from './comanda-fixtures';
import { discountAccess } from './discount-fixtures';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

// Fase 12.1-06: desconto na comanda (D-04/D-05) com autor, motivo, histórico e ações.

function withTypenames(c: ComandaData) {
  return {
    __typename: 'Comanda',
    ...c,
    client: { __typename: 'Client', ...c.client },
    discount: c.discount ? { __typename: 'ComandaDiscount', ...c.discount } : null,
    discountHistory: c.discountHistory.map((e) => ({ __typename: 'ComandaDiscountEvent', ...e })),
    items: c.items.map((i) => ({
      __typename: 'ComandaItem',
      ...i,
      professional: { __typename: 'Member', ...i.professional },
    })),
    payments: c.payments.map((p) => ({ __typename: 'ComandaPayment', ...p })),
    commissions: c.commissions.map((x) => ({ __typename: 'ComandaCommission', ...x })),
  };
}

function payload(field: string, comanda: ComandaData | null, errors: object[] = []) {
  return {
    data: {
      [field]: {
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
        </Routes>
      </MemoryRouter>
    </MockedProvider>,
  );
}

const service: ComandaItemData = {
  id: 'i1',
  kind: 'service',
  serviceId: 's1',
  productId: null,
  packageId: null,
  appointmentId: 'a1',
  serviceVariantId: null,
  professionalId: 'm1',
  professional: { id: 'm1', displayName: 'Ana Pro' },
  name: 'Penteado',
  quantity: 1,
  listUnitPrice: '150.00',
  unitPrice: '150.00',
  total: '135.00',
  discountAmount: '15.00',
  contractId: null,
  contractCode: null,
  includedInEvent: false,
  linkableContractId: null,
  linkableContractCode: null,
};

const walkIn: ComandaItemData = {
  ...service,
  id: 'i2',
  appointmentId: null,
  name: 'Escova avulsa',
  total: '150.00',
  discountAmount: '0.00',
};

const history: ComandaDiscountEventData[] = [
  {
    id: 'e2',
    action: 'changed',
    type: 'percent',
    value: '10.00',
    amount: '15.00',
    reason: 'Cliente fiel',
    actorId: 'u1',
    actorName: 'Gerente Ana',
    createdAt: '2026-11-28T17:05:00.000Z',
  },
  {
    id: 'e1',
    action: 'granted',
    type: 'amount',
    value: '20.00',
    amount: '20.00',
    reason: 'Indicação',
    actorId: null,
    actorName: null,
    createdAt: '2026-11-27T12:00:00.000Z',
  },
];

function discounted(over: Partial<ComandaData> = {}): ComandaData {
  return makeComanda({
    subtotal: '150.00',
    total: '135.00',
    owed: '135.00',
    remaining: '135.00',
    items: [service],
    discount: {
      type: 'percent',
      value: '10.00',
      amount: '15.00',
      reason: 'Cliente fiel',
      grantedById: 'u1',
      grantedByName: 'Gerente Ana',
      grantedAt: '2026-11-28T17:05:00.000Z',
    },
    discountHistory: history,
    ...over,
  });
}

function plain(items: ComandaItemData[]): ComandaData {
  return makeComanda({
    subtotal: '150.00',
    total: '150.00',
    owed: '150.00',
    remaining: '150.00',
    items: items.map((i) => ({ ...i, total: '150.00', discountAmount: '0.00' })),
  });
}

describe('Comanda com desconto (12.1-06)', () => {
  beforeEach(() => {
    useAuthStore.setState({
      permissions: ['comanda.read', 'comanda.write', 'comanda.close', 'comanda.discount'],
      access: discountAccess(true),
    });
    vi.mocked(toast.success).mockClear();
  });
  afterEach(() => useAuthStore.setState({ access: null }));

  it('sem desconto e sem permissão: não mostra Subtotal nem a linha do desconto', async () => {
    useAuthStore.setState({ access: discountAccess(false) });
    renderPage(plain([service]));
    await screen.findByTestId('comanda-item-i1');
    expect(screen.queryByTestId('comanda-subtotal')).not.toBeInTheDocument();
    expect(screen.queryByTestId('comanda-discount-row')).not.toBeInTheDocument();
    expect(screen.queryByTestId('comanda-discount')).not.toBeInTheDocument();
  });

  it('mostra Subtotal, Desconto, quem concedeu, quando (fuso do salão) e o motivo', async () => {
    renderPage(discounted());
    expect(await screen.findByTestId('comanda-subtotal')).toHaveTextContent('R$ 150,00');
    const row = screen.getByTestId('comanda-discount-row');
    expect(row).toHaveTextContent('Desconto 10% (R$ 15,00)');
    expect(row).toHaveTextContent('- R$ 15,00');
    const meta = screen.getByTestId('comanda-discount-meta');
    expect(meta).toHaveTextContent('Concedido por Gerente Ana em 28/11/2026 14:05');
    expect(meta).toHaveTextContent('Motivo: Cliente fiel');
    expect(
      screen.getByText('R$ 135,00', { selector: 'span.text-headline-sm' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('comanda-item-discount-i1')).toHaveTextContent('desconto - R$ 15,00');
  });

  it('Ver histórico lista os eventos na ordem recebida, com Pessoa removida sem autor', async () => {
    renderPage(discounted());
    const toggle = await screen.findByTestId('comanda-discount-history-toggle');
    expect(toggle).toHaveTextContent('Ver histórico (2)');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveTextContent('Esconder histórico');
    const list = screen.getByTestId('comanda-discount-history');
    const rows = within(list).getAllByTestId('comanda-discount-history-item');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Alterado');
    expect(rows[0]).toHaveTextContent('10% (R$ 15,00)');
    expect(rows[0]).toHaveTextContent('Gerente Ana');
    expect(rows[0]).toHaveTextContent('28/11/2026 14:05');
    expect(rows[0]).toHaveTextContent('Motivo: Cliente fiel');
    expect(rows[1]).toHaveTextContent('Concedido');
    expect(rows[1]).toHaveTextContent('R$ 20,00');
    expect(rows[1]).toHaveTextContent('Pessoa removida');
    expect(rows[1]).toHaveTextContent('27/11/2026 09:00');
    expect(rows[1]).toHaveTextContent('Motivo: Indicação');
  });

  it('aberta e com a permissão: Alterar e Remover visíveis', async () => {
    renderPage(discounted());
    expect(await screen.findByTestId('comanda-discount-edit')).toHaveTextContent('Alterar');
    expect(screen.getByTestId('comanda-discount-remove')).toHaveTextContent('Remover');
    expect(screen.queryByTestId('comanda-discount-add')).not.toBeInTheDocument();
  });

  it('sem desconto nem histórico, com item de agendamento: Dar desconto visível', async () => {
    renderPage(plain([service]));
    expect(await screen.findByTestId('comanda-discount-add')).toHaveTextContent('Dar desconto');
    expect(screen.queryByTestId('comanda-subtotal')).not.toBeInTheDocument();
    expect(screen.queryByTestId('comanda-discount-history-toggle')).not.toBeInTheDocument();
  });

  it('só com serviço avulso: sem Dar desconto', async () => {
    renderPage(plain([walkIn]));
    await screen.findByTestId('comanda-item-i2');
    expect(screen.queryByTestId('comanda-discount-add')).not.toBeInTheDocument();
  });

  it('sem a permissão Conceder desconto: sem botões, desconto e histórico visíveis', async () => {
    useAuthStore.setState({ access: discountAccess(false) });
    renderPage(discounted());
    expect(await screen.findByTestId('comanda-discount-row')).toBeInTheDocument();
    expect(screen.getByTestId('comanda-discount-history-toggle')).toBeInTheDocument();
    expect(screen.queryByTestId('comanda-discount-edit')).not.toBeInTheDocument();
    expect(screen.queryByTestId('comanda-discount-remove')).not.toBeInTheDocument();
    expect(screen.queryByTestId('comanda-discount-add')).not.toBeInTheDocument();
  });

  it('comanda fechada: sem botões, desconto visível', async () => {
    renderPage(discounted({ status: 'closed', canClose: true, closeError: null }));
    expect(await screen.findByTestId('comanda-discount-meta')).toBeInTheDocument();
    expect(screen.queryByTestId('comanda-discount-edit')).not.toBeInTheDocument();
    expect(screen.queryByTestId('comanda-discount-remove')).not.toBeInTheDocument();
    expect(screen.queryByTestId('comanda-discount-add')).not.toBeInTheDocument();
  });

  it('Alterar: diálogo preenchido, motivo obrigatório e erro do servidor inline', async () => {
    const input = { comandaId: 'cm1', type: 'percent', value: '20.00', reason: 'Ajuste' };
    renderPage(discounted(), [
      {
        request: { query: SetComandaDiscountMutation, variables: { input } },
        result: payload('setComandaDiscount', null, [
          {
            code: 'DISCOUNT_BELOW_PAID',
            message: 'Remova ou reduza os pagamentos antes de aumentar o desconto.',
          },
        ]),
      },
    ]);
    await userEvent.click(await screen.findByTestId('comanda-discount-edit'));
    const dialog = await screen.findByTestId('discount-dialog');
    expect(within(dialog).getByText('Alterar desconto')).toBeInTheDocument();
    expect(screen.getByTestId('discount-dialog-type')).toHaveValue('percent');
    const value = screen.getByTestId('discount-dialog-value');
    expect(value).toHaveValue('10,00');
    expect(screen.getByTestId('discount-dialog-reason')).toHaveValue('');
    const submit = screen.getByTestId('discount-dialog-submit');
    expect(submit).toBeDisabled();

    await userEvent.clear(value);
    await userEvent.type(value, '2000');
    expect(value).toHaveValue('20,00');
    await userEvent.type(screen.getByTestId('discount-dialog-reason'), 'Aj');
    expect(submit).toBeDisabled();
    await userEvent.type(screen.getByTestId('discount-dialog-reason'), 'uste');
    expect(submit).toBeEnabled();
    await userEvent.click(submit);

    expect(await screen.findByTestId('discount-dialog-error')).toHaveTextContent(
      'Remova ou reduza os pagamentos antes de aumentar o desconto.',
    );
    expect(screen.getByTestId('discount-dialog')).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('Alterar com sucesso: toast Desconto atualizado. e o diálogo fecha', async () => {
    const input = { comandaId: 'cm1', type: 'amount', value: '20.00', reason: 'Ajuste' };
    const after = discounted({
      total: '130.00',
      discount: { ...discounted().discount!, type: 'amount', value: '20.00', amount: '20.00' },
    });
    renderPage(discounted(), [
      {
        request: { query: SetComandaDiscountMutation, variables: { input } },
        result: payload('setComandaDiscount', after),
      },
    ]);
    await userEvent.click(await screen.findByTestId('comanda-discount-edit'));
    await userEvent.selectOptions(screen.getByTestId('discount-dialog-type'), 'amount');
    expect(screen.getByTestId('discount-dialog-value')).toHaveValue('');
    await userEvent.type(screen.getByTestId('discount-dialog-value'), '2000');
    await userEvent.type(screen.getByTestId('discount-dialog-reason'), 'Ajuste');
    await userEvent.click(screen.getByTestId('discount-dialog-submit'));

    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('Desconto atualizado.'));
    await vi.waitFor(() => expect(screen.queryByTestId('discount-dialog')).not.toBeInTheDocument());
    expect(await screen.findByTestId('comanda-discount-row')).toHaveTextContent('R$ 20,00');
  });

  it('Dar desconto: título próprio e diálogo vazio', async () => {
    renderPage(plain([service]));
    await userEvent.click(await screen.findByTestId('comanda-discount-add'));
    const dialog = await screen.findByTestId('discount-dialog');
    expect(within(dialog).getByText('Dar desconto')).toBeInTheDocument();
    expect(screen.getByTestId('discount-dialog-value')).toHaveValue('');
    expect(screen.getByTestId('discount-dialog-submit')).toBeDisabled();
  });

  it('Remover: só motivo, chama removeComandaDiscount e mostra Desconto removido.', async () => {
    const input = { comandaId: 'cm1', reason: 'Lançado errado' };
    renderPage(discounted(), [
      {
        request: { query: RemoveComandaDiscountMutation, variables: { input } },
        result: payload('removeComandaDiscount', plain([service])),
      },
    ]);
    await userEvent.click(await screen.findByTestId('comanda-discount-remove'));
    const dialog = await screen.findByTestId('discount-dialog');
    expect(within(dialog).getByText('Remover desconto', { selector: 'h2' })).toBeInTheDocument();
    expect(screen.queryByTestId('discount-dialog-value')).not.toBeInTheDocument();
    expect(screen.queryByTestId('discount-dialog-type')).not.toBeInTheDocument();
    expect(screen.getByTestId('discount-dialog-submit')).toBeDisabled();
    await userEvent.type(screen.getByTestId('discount-dialog-reason'), 'Lançado errado');
    await userEvent.click(screen.getByTestId('discount-dialog-submit'));

    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('Desconto removido.'));
    await vi.waitFor(() =>
      expect(screen.queryByTestId('comanda-discount-row')).not.toBeInTheDocument(),
    );
  });
});
