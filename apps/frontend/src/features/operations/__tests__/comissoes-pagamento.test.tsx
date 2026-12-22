import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter } from 'react-router-dom';
import { MembersQuery } from '@/features/catalog/api/members.api';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import {
  CommissionPaymentsQuery,
  CommissionRecordsQuery,
  CommissionTotalsQuery,
  RecordCommissionPaymentMutation,
} from '../api/financial.api';
import { ComissoesCalculadasPage } from '../pages/ComissoesCalculadasPage';

type Vars = Record<string, unknown>;

const total = (over: Record<string, unknown> = {}) => ({
  __typename: 'CommissionMemberTotal',
  memberId: 'a',
  memberName: 'Ana',
  memberPhone: null,
  total: '800.00',
  records: 2,
  noRuleCount: 0,
  paidTotal: '300.00',
  openTotal: '500.00',
  ...over,
});

const payment = (over: Record<string, unknown> = {}) => ({
  __typename: 'CommissionPaymentEntry',
  id: 'p1',
  memberId: 'a',
  memberName: 'Ana',
  amount: '300.00',
  paidOn: '2026-12-20',
  method: 'pix',
  note: 'adiantamento',
  reversesPaymentId: null,
  reversed: false,
  createdByName: 'Jessica',
  createdAt: '2026-12-20T12:00:00.000Z',
  ...over,
});

function renderPage(opts: {
  totals?: unknown[];
  payments?: unknown[];
  extra?: MockedResponse[];
} = {}) {
  const mocks: MockedResponse[] = [
    {
      request: { query: CommissionTotalsQuery },
      variableMatcher: () => true,
      result: { data: { commissionTotals: opts.totals ?? [total()] } },
      maxUsageCount: 10,
    },
    {
      request: { query: CommissionPaymentsQuery },
      variableMatcher: () => true,
      result: { data: { commissionPayments: opts.payments ?? [] } },
      maxUsageCount: 10,
    },
    { request: { query: MembersQuery }, result: { data: { members: [] } }, maxUsageCount: 10 },
    {
      request: { query: CommissionRecordsQuery },
      variableMatcher: () => true,
      result: { data: { commissionRecords: [] } },
      maxUsageCount: 10,
    },
    ...(opts.extra ?? []),
  ];
  return render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter>
        <ComissoesCalculadasPage />
      </MemoryRouter>
    </MockedProvider>,
  );
}

describe('Comissões — pagamento à profissional (261222-cpg)', () => {
  beforeEach(() => {
    useAuthStore.setState({
      permissions: ['commissionRecord.read', 'commissionPayment.write'],
      roleName: 'MANAGER',
    });
  });

  it('mostra o que já foi pago e o que está em aberto', async () => {
    renderPage();
    expect(await screen.findByTestId('commission-paid-a')).toHaveTextContent('R$ 300,00');
    expect(screen.getByTestId('commission-open-a')).toHaveTextContent('R$ 500,00');
  });

  it('registra pagamento com valor, data e forma', async () => {
    const captured = { vars: null as Vars | null };
    renderPage({
      extra: [
        {
          request: { query: RecordCommissionPaymentMutation },
          variableMatcher: (vars: Vars) => {
            captured.vars = vars;
            return true;
          },
          result: {
            data: {
              recordCommissionPayment: {
                __typename: 'CommissionPaymentPayload',
                payment: payment(),
                errors: [],
              },
            },
          },
        },
      ],
    });

    fireEvent.click(await screen.findByTestId('commission-pay-a'));
    const dialog = await screen.findByTestId('commission-payment-dialog');
    // o em aberto já vem sugerido no valor
    expect(screen.getByTestId('commission-payment-amount')).toHaveValue('500,00');
    expect(dialog).toHaveTextContent('Ana');

    fireEvent.change(screen.getByTestId('commission-payment-amount'), {
      target: { value: '20000' },
    });
    fireEvent.change(screen.getByTestId('commission-payment-date'), {
      target: { value: '20/12/2026' },
    });
    fireEvent.change(screen.getByTestId('commission-payment-method'), {
      target: { value: 'cash' },
    });
    fireEvent.click(screen.getByTestId('commission-payment-submit'));

    await waitFor(() => expect(captured.vars).not.toBeNull());
    expect((captured.vars as Vars).input).toMatchObject({
      memberId: 'a',
      amount: '200.00',
      paidOn: '2026-12-20',
      method: 'cash',
    });
  });

  it('lista os pagamentos do período e marca o estorno', async () => {
    renderPage({
      payments: [
        payment(),
        payment({
          id: 'p2',
          amount: '-300.00',
          reversesPaymentId: 'p1',
          note: 'valor errado',
        }),
      ],
      totals: [total({ paidTotal: '0.00', openTotal: '800.00' })],
    });

    const list = await screen.findByTestId('commission-payments');
    expect(list).toHaveTextContent('20/12/2026');
    expect(list).toHaveTextContent('Pix');
    expect(list).toHaveTextContent('adiantamento');
    expect(screen.getByTestId('commission-payment-p2')).toHaveTextContent('Estorno');
    expect(screen.getByTestId('commission-payment-p2')).toHaveTextContent('R$ -300,00');
    // estornado não oferece estornar de novo
    expect(screen.queryByTestId('commission-payment-reverse-p2')).not.toBeInTheDocument();
  });

  it('sem permissão de pagar, não há botão nem ação de estorno', async () => {
    useAuthStore.setState({ permissions: ['commissionRecord.read'], roleName: 'ATTENDANT' });
    renderPage({ payments: [payment()] });

    expect(await screen.findByTestId('commission-paid-a')).toBeInTheDocument();
    expect(screen.queryByTestId('commission-pay-a')).not.toBeInTheDocument();
    expect(screen.queryByTestId('commission-payment-reverse-p1')).not.toBeInTheDocument();
  });

  it('a profissional vê o quanto recebeu, mas não registra pagamento', async () => {
    useAuthStore.setState({ permissions: ['commissionRecord.read'], roleName: 'PROFESSIONAL' });
    renderPage({ payments: [payment()] });

    expect(await screen.findByTestId('commission-paid-a')).toHaveTextContent('R$ 300,00');
    expect(screen.queryByTestId('commission-pay-a')).not.toBeInTheDocument();
  });
});
