import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { accessWithout } from '@/features/access/__tests__/access-fixture';
import { MODULE_IDS } from '@/features/access/modules';
import { ComandaQuery, type ComandaData, type ComandaItemData } from '../api/comandas.api';
import { ComandaPage } from '../pages/ComandaPage';
import { PaymentPanel } from '../components/comanda/PaymentPanel';
import { makeComanda } from './comanda-fixtures';

// Fase 13: a comanda só oferece entradas de módulos ligados; dado antigo continua listado (D-03).

const PERMS = ['comanda.read', 'comanda.write', 'comanda.close'];

function setModulesOff(off: readonly string[]) {
  const access = accessWithout(
    [],
    ['fin-comandas'],
    MODULE_IDS.filter((m) => !off.includes(m)),
  );
  useAuthStore.setState({ access: { ...access, permissions: PERMS }, permissions: PERMS });
}

function withTypenames(c: ComandaData) {
  return {
    __typename: 'Comanda',
    ...c,
    client: { __typename: 'Client', ...c.client },
    items: c.items.map((i) => ({
      __typename: 'ComandaItem',
      ...i,
      professional: { __typename: 'Member', ...i.professional },
    })),
    payments: c.payments.map((p) => ({ __typename: 'ComandaPayment', ...p })),
    commissions: c.commissions.map((x) => ({ __typename: 'ComandaCommission', ...x })),
  };
}

const trial: ComandaItemData = {
  id: 'i1',
  kind: 'service',
  serviceId: 's1',
  productId: null,
  packageId: null,
  appointmentId: 'a1',
  serviceVariantId: null,
  professionalId: 'm1',
  professional: { id: 'm1', displayName: 'Jessica Seixas' },
  name: 'Maquiagem noiva',
  quantity: 1,
  listUnitPrice: '0.00',
  unitPrice: '0.00',
  total: '0.00',
  discountAmount: '0.00',
  contractId: null,
  contractCode: null,
  includedInEvent: false,
  linkableContractId: 'k1',
  linkableContractCode: 'CT-2026-008',
};

function renderPage(comanda: ComandaData) {
  const mocks: MockedResponse[] = [
    {
      request: { query: ComandaQuery, variables: { id: 'cm1' } },
      result: { data: { comanda: withTypenames(comanda) } },
    },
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

function renderPanel(comanda: ComandaData) {
  render(
    <PaymentPanel
      comanda={comanda}
      canWrite
      canClose
      busy={false}
      onAddPayment={vi.fn().mockResolvedValue(undefined)}
      onRemovePayment={vi.fn().mockResolvedValue(undefined)}
      onClose={vi.fn().mockResolvedValue(undefined)}
    />,
  );
}

const methodValues = () =>
  Array.from(
    (screen.getByTestId('payment-method-select') as HTMLSelectElement).options,
    (o) => o.value,
  );

describe('comanda por módulo', () => {
  beforeEach(() => {
    useAuthStore.setState({ permissions: PERMS });
  });
  afterEach(() => {
    useAuthStore.setState({ access: null });
  });

  it('todos ligados: serviço, produto, pacote e vínculo a contrato', async () => {
    setModulesOff([]);
    renderPage(makeComanda({ id: 'cm1', items: [trial] }));
    expect(await screen.findByTestId('comanda-add-service')).toBeInTheDocument();
    expect(screen.getByTestId('comanda-add-product')).toBeInTheDocument();
    expect(screen.getByTestId('comanda-add-package')).toBeInTheDocument();
    expect(screen.getByTestId('item-link-contract-i1')).toBeInTheDocument();
  });

  it('Produtos desligado: sem Adicionar produto; serviço e pacote continuam', async () => {
    setModulesOff(['produtos']);
    renderPage(makeComanda({ id: 'cm1' }));
    expect(await screen.findByTestId('comanda-add-service')).toBeInTheDocument();
    expect(screen.queryByTestId('comanda-add-product')).toBeNull();
    expect(screen.getByTestId('comanda-add-package')).toBeInTheDocument();
  });

  it('Pacotes desligado: sem Adicionar pacote', async () => {
    setModulesOff(['pacotes']);
    renderPage(makeComanda({ id: 'cm1' }));
    expect(await screen.findByTestId('comanda-add-service')).toBeInTheDocument();
    expect(screen.queryByTestId('comanda-add-package')).toBeNull();
    expect(screen.getByTestId('comanda-add-product')).toBeInTheDocument();
  });

  it('Contratos desligado: sem o vínculo do item a contrato', async () => {
    setModulesOff(['contratos']);
    renderPage(makeComanda({ id: 'cm1', items: [trial] }));
    await screen.findByTestId('comanda-item-i1');
    expect(screen.queryByTestId('item-link-contract-i1')).toBeNull();
  });
});

describe('pagamento por módulo', () => {
  afterEach(() => {
    useAuthStore.setState({ access: null });
  });

  it('todos ligados: crédito em cache aparece como aviso, atalho e forma de pagamento', () => {
    setModulesOff([]);
    renderPanel(makeComanda({ clientCreditBalance: '50.00' }));
    expect(screen.getByTestId('payment-credit-callout')).toBeInTheDocument();
    expect(screen.getByTestId('payment-use-credit')).toBeInTheDocument();
    expect(methodValues()).toContain('client_credit');
  });

  it('Financeiro desligado: sem aviso, atalho nem forma Crédito, mesmo com saldo em cache', () => {
    setModulesOff(['financeiro']);
    renderPanel(makeComanda({ clientCreditBalance: '50.00' }));
    expect(screen.queryByTestId('payment-credit-callout')).toBeNull();
    expect(screen.queryByTestId('payment-use-credit')).toBeNull();
    expect(methodValues()).not.toContain('client_credit');
  });

  it('Financeiro desligado: linha de crédito já lançada continua listada', () => {
    setModulesOff(['financeiro']);
    renderPanel(
      makeComanda({
        clientCreditBalance: '50.00',
        paid: '50.00',
        remaining: '85.00',
        payments: [
          { id: 'p1', method: 'client_credit', amount: '50.00', paidAt: '', memberId: null },
        ],
      }),
    );
    expect(screen.getByTestId('payment-row-p1')).toBeInTheDocument();
    expect(screen.queryByTestId('payment-credit-callout')).toBeNull();
    expect(methodValues()).not.toContain('client_credit');
  });
});
