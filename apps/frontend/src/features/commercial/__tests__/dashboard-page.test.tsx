import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { CommercialDealsQuery } from '../api/deals.api';
import { CommercialStagesQuery } from '../api/leads.api';
import { CommercialRemindersQuery } from '../api/reminders.api';
import { CommercialDashboardPage } from '../pages/CommercialDashboardPage';
import { setRole } from './commercial-fixtures';

function stage(id: string, name: string, position: number, kind: string, slaDays: number | null) {
  return {
    __typename: 'CommercialStage',
    id,
    name,
    color: '#3b82f6',
    position,
    slaDays,
    kind,
    isSystem: kind !== 'open',
    openDeals: 0,
  };
}
const ST = [stage('st-novo', 'Novo', 0, 'open', 1), stage('st-ganho', 'Ganho', 1, 'won', null)];

const now = new Date();
const iso = (msFromNow: number) => new Date(now.getTime() + msFromNow).toISOString();

function deal(over: Record<string, unknown>) {
  return {
    __typename: 'CommercialDeal',
    id: 'd1',
    leadId: 'l1',
    lead: { __typename: 'CommercialLeadRef', id: 'l1', fullName: 'Ana Souza', phone: null, email: null },
    stage: ST[0],
    status: 'open',
    kind: 'noiva',
    beneficiaryName: null,
    eventDate: null,
    package: null,
    packageName: null,
    packagePrice: null,
    discountAmount: '0.00',
    finalAmount: '1000.00',
    assignee: null,
    source: 'manual',
    location: null,
    notes: null,
    stageEnteredAt: iso(-3 * 86_400_000),
    lastInteractionAt: null,
    overdue: true,
    overdueSince: iso(-2 * 86_400_000),
    lostReasonCode: null,
    lostReasonText: null,
    closedAt: null,
    wonContractId: null,
    createdAt: iso(-3 * 86_400_000),
    ...over,
  };
}

function reminder(over: Record<string, unknown>) {
  return {
    __typename: 'CommercialReminder',
    id: 'r1',
    title: 'Ligar para Ana',
    description: null,
    dueAt: iso(-3_600_000),
    completedAt: null,
    notifiedAt: null,
    source: 'manual',
    overdue: true,
    lead: { __typename: 'CommercialLeadRef', id: 'l1', fullName: 'Ana Souza', phone: null, email: null },
    dealId: 'd1',
    dealKind: 'noiva',
    dealEventDate: null,
    dealStageName: 'Novo',
    createdBy: { __typename: 'CommercialMember', id: 'm-1', displayName: 'Bia', roleName: 'MANAGER' },
    ...over,
  };
}

function renderPage(deals: unknown[], reminders: unknown[]) {
  const mocks: MockedResponse[] = [
    {
      request: { query: CommercialDealsQuery },
      variableMatcher: () => true,
      maxUsageCount: 5,
      result: { data: { commercialDeals: { __typename: 'CommercialDealPage', total: deals.length, items: deals } } },
    },
    { request: { query: CommercialStagesQuery }, maxUsageCount: 5, result: { data: { commercialStages: ST } } },
    {
      request: { query: CommercialRemindersQuery },
      variableMatcher: () => true,
      maxUsageCount: 5,
      result: {
        data: {
          commercialReminders: { __typename: 'CommercialReminderPage', total: reminders.length, items: reminders },
        },
      },
    },
  ];
  render(
    <MemoryRouter>
      <MockedProvider mocks={mocks}>
        <CommercialDashboardPage />
      </MockedProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  useAuthStore.setState({ fullName: 'Bianca de Menezes' });
  try {
    sessionStorage.clear();
  } catch {
    /* ignore */
  }
});
afterEach(() => setRole(null));

describe('CommercialDashboardPage', () => {
  it('gestor vê saudação, resultado, prazo do funil, próximas ações e status do pipeline', async () => {
    setRole('MANAGER');
    renderPage(
      [deal({}), deal({ id: 'd2', status: 'won', stage: ST[1], overdue: false, closedAt: iso(-60_000), finalAmount: '1200.00' })],
      // lembrete de outra pessoa: o aviso de "meus atrasados" não abre
      [reminder({ createdBy: { __typename: 'CommercialMember', id: 'm-2', displayName: 'Carla', roleName: 'ATTENDANT' } })],
    );
    expect(await screen.findByText('Olá, Bianca!')).toBeTruthy();
    expect(await screen.findByTestId('pipeline-metrics')).toBeTruthy();

    const result = screen.getByRole('region', { name: 'Resultado com filtro' });
    expect(result.textContent).toContain('Contratos fechados');
    expect(result.textContent).toContain('R$ 1.200,00');

    const prazo = screen.getByRole('region', { name: 'Prazo do funil' });
    const estourado = within(prazo).getByRole('link', { name: /Prazo estourado/ });
    expect(estourado.getAttribute('href')).toBe('/comercial/pipeline?prazo=estourado');
    expect(estourado.textContent).toContain('1');

    const acoes = screen.getByRole('region', { name: 'Próximas ações' });
    expect(within(acoes).getByTestId('action-r1').textContent).toContain('Atrasado');

    const status = screen.getByRole('region', { name: 'Status do Pipeline' });
    expect(status.textContent).toContain('Novo');
    expect(status.textContent).toContain('1 lead');
  });

  it('atrasados abrem o aviso uma vez por sessão; atendente não vê os blocos de gestão', async () => {
    setRole('ATTENDANT');
    renderPage([deal({})], [reminder({})]);
    expect(await screen.findByRole('dialog', { name: 'Atenção' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Resultado com filtro' })).toBeNull();
    expect(screen.queryByTestId('pipeline-metrics')).toBeNull();
  });

  it('sem pendências mostra "Tarefas em dia" e próximas ações vazia', async () => {
    setRole('MANAGER');
    renderPage([], []);
    expect(await screen.findByText('Tarefas em dia')).toBeTruthy();
    expect(screen.getByText('Nenhuma ação pendente.')).toBeTruthy();
  });
});
