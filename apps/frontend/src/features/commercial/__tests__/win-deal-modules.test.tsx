import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toast } from 'sonner';
import { accessWithout } from '@/features/access/__tests__/access-fixture';
import { MODULE_IDS } from '@/features/access/modules';
import { ContractPackagesQuery } from '@/features/bridal/api/contracts.api';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import type { CommercialDeal } from '../api/deals.api';
import { CommercialLeadQuery } from '../api/leads.api';
import { WinCommercialDealMutation } from '../api/win.api';
import { DealFormDialog } from '../components/DealFormDialog';
import { DealInfoTab } from '../components/deal-sheet/DealInfoTab';
import { WinDealDialog } from '../components/WinDealDialog';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// Fase 13 (D-22 e decisão provisória 1): Comercial sem Contratos e sem Pacotes.

function modulesWithout(...off: string[]) {
  useAuthStore.setState({
    access: accessWithout([], ['comercial-pipeline'], MODULE_IDS.filter((m) => !off.includes(m))),
    accessFresh: true,
  });
}

function makeDeal(over: Record<string, unknown> = {}): CommercialDeal {
  return {
    id: 'd1',
    leadId: 'lead-ana',
    lead: { id: 'lead-ana', fullName: 'Ana Souza', phone: '11999990000', email: null },
    stage: {
      id: 'st-novo',
      name: 'Novo',
      color: '#3b82f6',
      position: 0,
      slaDays: 1,
      kind: 'open',
      isSystem: false,
      openDeals: 1,
    },
    status: 'open',
    kind: 'noiva',
    beneficiaryName: null,
    eventDate: '2027-05-10',
    package: null,
    packageName: null,
    packagePrice: null,
    discountAmount: '0.00',
    finalAmount: '0.00',
    assignee: null,
    source: 'manual',
    location: null,
    notes: null,
    stageEnteredAt: '2026-11-10T12:00:00.000Z',
    lastInteractionAt: null,
    overdue: false,
    overdueSince: null,
    lostReasonCode: null,
    lostReasonText: null,
    closedAt: null,
    wonContractId: null,
    createdAt: '2026-11-10T12:00:00.000Z',
    ...over,
  } as CommercialDeal;
}

const LEAD_SEM_CLIENTE = {
  __typename: 'CommercialLead',
  id: 'lead-ana',
  fullName: 'Ana Souza',
  phone: null,
  email: null,
  source: 'manual',
  notes: null,
  client: null,
  createdBy: null,
  consentAt: null,
  createdAt: '2026-11-10T12:00:00.000Z',
  openDeals: 1,
  lastInteractionAt: null,
  deals: [],
  interactions: [],
};

const leadMock: MockedResponse = {
  request: { query: CommercialLeadQuery },
  variableMatcher: () => true,
  result: { data: { commercialLead: LEAD_SEM_CLIENTE } },
};

function winMock(sent: Record<string, unknown>[]): MockedResponse {
  return {
    request: { query: WinCommercialDealMutation },
    variableMatcher: (v) => {
      sent.push((v as { input: Record<string, unknown> }).input);
      return true;
    },
    result: {
      data: {
        winCommercialDeal: {
          __typename: 'CommercialWinPayload',
          contractId: null,
          clientId: 'c1',
          errors: [],
        },
      },
    },
  };
}

/** Mock da consulta de pacotes que registra se ela foi disparada. */
function packagesMock(calls: { n: number }): MockedResponse {
  return {
    request: { query: ContractPackagesQuery },
    result: () => {
      calls.n += 1;
      return {
        data: {
          packages: [
            {
              __typename: 'Package',
              id: 'p1',
              name: 'Noiva Completo',
              price: '1000.00',
              depositKind: 'percent',
              depositValue: '30',
            },
          ],
        },
      };
    },
  };
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  useAuthStore.setState({ access: null, accessFresh: false });
  vi.restoreAllMocks();
});

describe('Marcar como ganho sem Contratos', () => {
  function renderWin(deal: CommercialDeal, mocks: MockedResponse[]) {
    render(
      <MemoryRouter initialEntries={['/comercial/pipeline']}>
        <MockedProvider mocks={mocks}>
          <Routes>
            <Route
              path="/comercial/pipeline"
              element={<WinDealDialog deal={deal} open onOpenChange={() => undefined} />}
            />
            <Route path="/clientes/:id" element={<div>Ficha da cliente</div>} />
            <Route path="/contratos/:id" element={<div>Contrato aberto</div>} />
          </Routes>
        </MockedProvider>
      </MemoryRouter>,
    );
  }

  it('não pede pacote, sinal nem debutante; conclui e abre a ficha da cliente', async () => {
    modulesWithout('contratos');
    const sent: Record<string, unknown>[] = [];
    renderWin(makeDeal({ kind: 'debutante' }), [leadMock, winMock(sent)]);
    await screen.findByDisplayValue('Ana Souza');

    expect(screen.queryByText('Escolha o pacote do negócio antes de marcar ganho')).toBeNull();
    expect(screen.queryByText('O sinal já foi pago?')).toBeNull();
    expect(screen.queryByLabelText('Nome da debutante')).toBeNull();

    const botao = screen.getByTestId('win-submit') as HTMLButtonElement;
    expect(botao.disabled).toBe(false);
    fireEvent.click(botao);

    await screen.findByText('Ficha da cliente');
    expect(sent[0]).toMatchObject({
      dealId: 'd1',
      beneficiaryName: null,
      depositPaid: false,
      depositLines: null,
    });
    expect(toast.success).toHaveBeenCalledWith('Negócio ganho. Cliente cadastrada.');
  });

  it('com Contratos ligado, negócio sem pacote continua bloqueado', async () => {
    modulesWithout();
    renderWin(makeDeal(), [leadMock]);
    await screen.findByDisplayValue('Ana Souza');
    expect(screen.getByText('Escolha o pacote do negócio antes de marcar ganho')).toBeTruthy();
    expect(screen.getByText('O sinal já foi pago?')).toBeTruthy();
    expect((screen.getByTestId('win-submit') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Negócio sem Pacotes', () => {
  function renderForm(mocks: MockedResponse[]) {
    render(
      <MockedProvider mocks={mocks}>
        <DealFormDialog open onOpenChange={() => undefined} leadId="lead-ana" onSaved={() => undefined} />
      </MockedProvider>,
    );
  }

  it('cadastro do negócio sem seletor de pacote e sem consultar pacotes', async () => {
    modulesWithout('pacotes');
    const calls = { n: 0 };
    renderForm([packagesMock(calls)]);
    expect(await screen.findByLabelText('Desconto (R$)')).toBeTruthy();
    expect(screen.queryByLabelText('Pacote')).toBeNull();
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.n).toBe(0);
  });

  it('com Pacotes ligado, o seletor aparece e a consulta roda', async () => {
    modulesWithout();
    const calls = { n: 0 };
    renderForm([packagesMock(calls)]);
    expect(await screen.findByLabelText('Pacote')).toBeTruthy();
    await waitFor(() => expect(calls.n).toBe(1));
  });

  it('painel do negócio sem seletor de pacote, sem desconto e sem consultar pacotes', async () => {
    modulesWithout('pacotes');
    const calls = { n: 0 };
    render(
      <MockedProvider mocks={[packagesMock(calls)]}>
        <DealInfoTab
          deal={makeDeal({ package: { id: 'p1', name: 'Noiva Completo', price: '1000.00' } })}
          stages={[]}
          assignees={[]}
          isManager={false}
          expanded
          onStageChange={() => undefined}
          onSaved={() => undefined}
          reminders={null}
        />
      </MockedProvider>,
    );
    expect(await screen.findByLabelText('Local')).toBeTruthy();
    expect(screen.queryByLabelText('Pacote')).toBeNull();
    expect(screen.queryByText('Desconto:')).toBeNull();
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.n).toBe(0);
  });
});
