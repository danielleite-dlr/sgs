import '@/infrastructure/i18n';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { accessWithout } from '@/features/access/__tests__/access-fixture';
import { MODULE_IDS } from '@/features/access/modules';
import DashboardPage from '@/pages/DashboardPage';
import { AppointmentsQuery } from '@/features/operations/api/appointments.api';
import { ComandasQuery } from '@/features/operations/api/comandas.api';
import { DashboardContractsQuery } from '@/features/operations/api/dashboard.api';
import { FinancialSummaryQuery } from '@/features/operations/api/financial.api';
import { CashForecastQuery } from '@/features/operations/api/forecast.api';
import { ClientHistoryQuery } from '../api/clients.api';
import type { ClientOverviewData } from '../api/clients.api';
import { ClientHistoryTab } from '../components/ClientHistoryTab';
import { ClientSituationView } from '../components/ClientSituation';

// Fase 13 (D-21): partes de módulo desligado somem sem aviso da ficha, do histórico e do Início.

vi.mock('@/config/features', () => ({ isPathEnabled: () => true }));

vi.mock('recharts', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactElement }) => (
      <div style={{ width: 600, height: 180 }}>{children}</div>
    ),
  };
});

const ITEMS = ['agenda', 'clientes-todos', 'fin-comandas', 'fin-controle', 'fin-previsao', 'contratos'];

/** Acesso com os módulos `off` desligados (itens deles não vêm do servidor, como no myAccess). */
function setModulesOff(off: readonly string[], items: readonly string[] = ITEMS) {
  useAuthStore.setState({
    access: accessWithout(
      [],
      items,
      MODULE_IDS.filter((m) => !off.includes(m)),
    ),
  });
}

afterEach(() => {
  useAuthStore.setState({ access: null });
});

const full: ClientOverviewData = {
  bridalGroups: [
    {
      id: 'g1',
      name: 'Casamento Graziele',
      eventKind: 'noiva',
      role: 'bride',
      eventDate: '2027-02-10',
      eventTime: '16:00',
      status: 'active',
      trialDates: [],
    },
  ],
  contracts: [
    {
      id: 'ct1',
      code: 'CT-2026-007',
      status: 'active',
      totalAmount: '3000.00',
      paid: '1000.00',
      balance: '2000.00',
      nextDueDate: null,
      nextDueAmount: null,
    },
  ],
  upcomingAppointments: [
    {
      id: 'a1',
      startsAt: '2027-01-05T15:00:00.000Z',
      serviceName: 'Escova',
      professionalName: 'Jessica',
      status: 'scheduled',
      kind: 'normal',
      comandaId: 'cm1',
      bridalGroupId: null,
    },
  ],
  openComandas: [],
  stats: { completedCount: 3, lastVisitAt: null, totalSpent: '450.00', creditBalance: '50.00' },
} as unknown as ClientOverviewData;

function renderView(overview: ClientOverviewData = full) {
  return render(
    <MemoryRouter>
      <ClientSituationView overview={overview} />
    </MemoryRouter>,
  );
}

describe('ficha da cliente por módulo', () => {
  it('todos ligados: grupo, contrato, crédito e Abrir comanda aparecem', () => {
    setModulesOff([]);
    renderView();
    expect(screen.getByTestId('client-groups')).toBeInTheDocument();
    expect(screen.getByTestId('client-contracts')).toBeInTheDocument();
    expect(screen.getByText('Crédito')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir comanda' })).toBeInTheDocument();
  });

  it('Eventos desligado: sem grupos de noiva mesmo com dado em cache', () => {
    setModulesOff(['eventos', 'contratos']);
    renderView();
    expect(screen.queryByTestId('client-groups')).toBeNull();
  });

  it('Contratos desligado: sem contratos', () => {
    setModulesOff(['contratos']);
    renderView();
    expect(screen.queryByTestId('client-contracts')).toBeNull();
    expect(screen.getByTestId('client-groups')).toBeInTheDocument();
  });

  it('Financeiro desligado: sem o número de Crédito', () => {
    setModulesOff(['financeiro']);
    renderView();
    expect(screen.queryByText('Crédito')).toBeNull();
    expect(screen.getByText('Total gasto')).toBeInTheDocument();
  });

  it('Comanda desligada: sem Abrir comanda', () => {
    setModulesOff(['comanda', 'comissoes']);
    renderView();
    expect(screen.queryByRole('link', { name: 'Abrir comanda' })).toBeNull();
    expect(screen.getByTestId('client-upcoming')).toBeInTheDocument();
  });
});

describe('histórico da cliente por módulo', () => {
  const openComanda = {
    id: 'cm9',
    code: 'C-2026-099',
    openedAt: '2026-11-23T12:00:00.000Z',
    firstAppointmentAt: '2026-11-23T15:00:00.000Z',
    total: '80.00',
    serviceNames: ['Escova'],
    professionalNames: ['Jessica'],
  };

  function renderTab(openComandas: unknown[] = []) {
    const mocks: MockedResponse[] = [
      {
        request: { query: ClientHistoryQuery, variables: { clientId: 'c1', filters: { kind: 'all' } } },
        result: { data: { clientHistory: [] } },
      },
    ];
    return render(
      <MockedProvider mocks={mocks}>
        <MemoryRouter>
          <ClientHistoryTab clientId="c1" openComandas={openComandas as never} />
        </MemoryRouter>
      </MockedProvider>,
    );
  }

  const kindOptions = () =>
    Array.from(
      (screen.getByLabelText(/Tipo/i) as HTMLSelectElement).options,
      (o) => o.value,
    );

  it('todos ligados: tipos de comanda e produto e bloco de comandas abertas', async () => {
    setModulesOff([]);
    renderTab([openComanda]);
    expect(await screen.findByTestId('client-open-comandas')).toBeInTheDocument();
    expect(kindOptions()).toEqual(['all', 'appointment', 'comanda', 'product']);
  });

  it('Comanda desligada: sem tipos de comanda/produto e sem comandas abertas', async () => {
    setModulesOff(['comanda', 'comissoes']);
    renderTab([openComanda]);
    expect(await screen.findByText('Sem histórico ainda')).toBeInTheDocument();
    expect(screen.queryByTestId('client-open-comandas')).toBeNull();
    expect(kindOptions()).toEqual(['all', 'appointment']);
  });

  it('Produtos desligado: sem o tipo de produto', async () => {
    setModulesOff(['produtos']);
    renderTab();
    await screen.findByText('Sem histórico ainda');
    expect(kindOptions()).toEqual(['all', 'appointment', 'comanda']);
  });
});

describe('Início por módulo', () => {
  function setup() {
    const calls = {
      appts: vi.fn(() => ({ data: { appointments: [] } })),
      comandas: vi.fn(() => ({ data: { comandas: [] } })),
      summary: vi.fn(() => ({ data: { financialSummary: null } })),
      contracts: vi.fn(() => ({ data: { contracts: [] } })),
      forecast: vi.fn(() => ({ data: { cashForecast: null } })),
    };
    const mk = (query: unknown, result: () => { data: Record<string, unknown> }): MockedResponse => ({
      request: { query: query as never },
      variableMatcher: () => true,
      maxUsageCount: 10,
      result,
    });
    render(
      <MockedProvider
        mocks={[
          mk(AppointmentsQuery, calls.appts),
          mk(ComandasQuery, calls.comandas),
          mk(FinancialSummaryQuery, calls.summary),
          mk(DashboardContractsQuery, calls.contracts),
          mk(CashForecastQuery, calls.forecast),
        ]}
      >
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </MockedProvider>,
    );
    return calls;
  }

  it('Contratos, Comanda e Financeiro desligados: sem cards nem consultas deles', async () => {
    // Itens desses módulos não vêm no myAccess; só a agenda fica.
    setModulesOff(['contratos', 'eventos', 'comanda', 'comissoes', 'financeiro'], ['agenda']);
    const calls = setup();
    await waitFor(() => expect(calls.appts).toHaveBeenCalled());
    expect(screen.queryByTestId('kpi-billed')).toBeNull();
    expect(screen.queryByTestId('kpi-brides')).toBeNull();
    expect(screen.queryByTestId('forecast-card')).toBeNull();
    expect(calls.comandas).not.toHaveBeenCalled();
    expect(calls.summary).not.toHaveBeenCalled();
    expect(calls.contracts).not.toHaveBeenCalled();
    expect(calls.forecast).not.toHaveBeenCalled();
  });
});
