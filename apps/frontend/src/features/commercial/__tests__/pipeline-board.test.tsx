import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import type * as permissions from '../commercial-permissions';
import type * as dndCore from '@dnd-kit/core';
import { CommercialDealQuery, CommercialDealsQuery, MoveCommercialDealMutation } from '../api/deals.api';
import {
  CommercialAssigneesQuery,
  CommercialLeadQuery,
  CommercialStagesQuery,
} from '../api/leads.api';
import { CommercialRemindersQuery } from '../api/reminders.api';
import { ContractPackagesQuery } from '@/features/bridal/api/contracts.api';
import { PipelinePage } from '../pages/PipelinePage';
import { setRole } from './commercial-fixtures';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const access = vi.hoisted(() => ({ canWinOverride: null as null | boolean }));
vi.mock('../commercial-permissions', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>() as typeof permissions;
  return {
    ...actual,
    useCommercialAccess: () => {
      const base = actual.useCommercialAccess();
      return access.canWinOverride === null ? base : { ...base, canWin: access.canWinOverride };
    },
  };
});

// Captura o onDragEnd do DndContext para simular o soltar do card.
const dnd = vi.hoisted(() => ({ onDragEnd: null as null | ((e: unknown) => void) }));
vi.mock('@dnd-kit/core', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>() as typeof dndCore;
  return {
    ...actual,
    DndContext: (props: { onDragEnd?: (e: unknown) => void } & Record<string, unknown>) => {
      dnd.onDragEnd = props.onDragEnd ?? null;
      return <actual.DndContext {...(props as object)} />;
    },
  };
});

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
const ST = [
  stage('st-novo', 'Novo', 0, 'open', 1),
  stage('st-contato', 'Contato', 1, 'open', 2),
  stage('st-proposta', 'Proposta', 2, 'open', 3),
  stage('st-negociacao', 'Negociação', 3, 'open', 3),
  stage('st-ganho', 'Ganho', 4, 'won', null),
  stage('st-perdido', 'Perdido', 5, 'lost', null),
];

function deal(over: Record<string, unknown>) {
  return {
    __typename: 'CommercialDeal',
    id: 'd1',
    leadId: 'lead-ana',
    lead: {
      __typename: 'CommercialLeadRef',
      id: 'lead-ana',
      fullName: 'Ana Souza',
      phone: null,
      email: null,
    },
    stage: ST[0],
    status: 'open',
    kind: 'noiva',
    beneficiaryName: null,
    eventDate: '2027-05-10',
    package: null,
    packageName: 'Noiva Completo',
    packagePrice: '1000.00',
    discountAmount: '0.00',
    finalAmount: '1000.00',
    assignee: {
      __typename: 'CommercialMember',
      id: 'm-1',
      displayName: 'Bia',
      roleName: 'ATTENDANT',
    },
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
  };
}

const DEALS = [
  deal({ id: 'd1' }),
  deal({
    id: 'd2',
    lead: { __typename: 'CommercialLeadRef', id: 'l2', fullName: 'Bia Lima', phone: null, email: null },
    leadId: 'l2',
    kind: 'debutante',
    beneficiaryName: 'Lia',
    stage: ST[1],
    overdue: true,
    finalAmount: '500.00',
  }),
];

function mocks(extra: MockedResponse[] = []): MockedResponse[] {
  return [
    {
      request: { query: CommercialDealsQuery },
      variableMatcher: () => true,
      maxUsageCount: 20,
      result: { data: { commercialDeals: { __typename: 'CommercialDealPage', total: 2, items: DEALS } } },
    },
    {
      request: { query: CommercialStagesQuery },
      maxUsageCount: 20,
      result: { data: { commercialStages: ST } },
    },
    {
      request: { query: CommercialAssigneesQuery },
      maxUsageCount: 20,
      result: { data: { commercialAssignees: [] } },
    },
    ...extra,
  ];
}

function renderPage(extra: MockedResponse[] = [], url = '/comercial/pipeline') {
  render(
    <MemoryRouter initialEntries={[url]}>
      <MockedProvider mocks={mocks(extra)}>
        <PipelinePage />
      </MockedProvider>
    </MemoryRouter>,
  );
}

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  dnd.onDragEnd = null;
  access.canWinOverride = null;
  vi.clearAllMocks();
});
afterEach(() => {
  setRole(null);
  vi.restoreAllMocks();
});

describe('Pipeline', () => {
  it('mostra uma coluna por etapa, contagem, soma, card e selo Atrasado', async () => {
    setRole('MANAGER');
    renderPage();
    await screen.findByTestId('deal-d1');
    expect(screen.getAllByTestId(/^stage-/).length).toBe(6);
    expect(screen.getByTestId('pipeline-metrics')).toBeTruthy();
    const novo = screen.getByTestId('stage-st-novo');
    expect(novo.textContent).toContain('Novo (1)');
    expect(novo.textContent).toContain('R$ 1.000,00');
    expect(novo.textContent).toContain('Noiva Completo');
    const d2 = screen.getByTestId('deal-d2');
    expect(d2.getAttribute('data-overdue')).toBe('true');
    expect(within(d2).getByLabelText('Prazo da etapa estourado')).toBeTruthy();
    expect(d2.textContent).toContain('Debutante — Lia');
    expect(screen.getByTestId('deal-d1').getAttribute('data-overdue')).toBeNull();
  });

  it('soltar em outra etapa move na hora e envia { id, stageId }', async () => {
    setRole('ATTENDANT');
    const sent: Record<string, unknown>[] = [];
    renderPage([
      {
        request: { query: MoveCommercialDealMutation },
        variableMatcher: (v) => {
          sent.push(v as Record<string, unknown>);
          return true;
        },
        delay: 50,
        result: {
          data: {
            moveCommercialDeal: {
              __typename: 'CommercialDealPayload',
              deal: deal({ id: 'd1', stage: ST[1] }),
              errors: [],
            },
          },
        },
      },
    ]);
    await screen.findByTestId('deal-d1');
    act(() => dnd.onDragEnd!({ active: { id: 'd1' }, over: { id: 'st-contato' } }));
    // otimista: já está em Contato antes da resposta
    await waitFor(() =>
      expect(within(screen.getByTestId('stage-st-contato')).queryByTestId('deal-d1')).toBeTruthy(),
    );
    await waitFor(() => expect(sent).toEqual([{ id: 'd1', stageId: 'st-contato' }]));
  });

  it('se a API recusa, o card volta para a etapa original e aparece toast', async () => {
    setRole('ATTENDANT');
    renderPage([
      {
        request: { query: MoveCommercialDealMutation },
        variableMatcher: () => true,
        delay: 30,
        result: {
          data: {
            moveCommercialDeal: {
              __typename: 'CommercialDealPayload',
              deal: null,
              errors: [{ __typename: 'UserError', code: 'DEAL_CLOSED', message: 'Negócio fechado', field: null }],
            },
          },
        },
      },
    ]);
    await screen.findByTestId('deal-d1');
    act(() => dnd.onDragEnd!({ active: { id: 'd1' }, over: { id: 'st-contato' } }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Negócio fechado'));
    await waitFor(() =>
      expect(within(screen.getByTestId('stage-st-novo')).queryByTestId('deal-d1')).toBeTruthy(),
    );
  });

  it('soltar em Ganho ou Perdido não move: abre os diálogos', async () => {
    setRole('ATTENDANT');
    renderPage();
    await screen.findByTestId('deal-d1');
    act(() => dnd.onDragEnd!({ active: { id: 'd1' }, over: { id: 'st-ganho' } }));
    await screen.findByRole('dialog', { name: /Marcar como ganho|Negócio ganho/i });
  });

  it('menu Mover para… lista as outras etapas abertas e move', async () => {
    setRole('ATTENDANT');
    const sent: Record<string, unknown>[] = [];
    renderPage([
      {
        request: { query: MoveCommercialDealMutation },
        variableMatcher: (v) => {
          sent.push(v as Record<string, unknown>);
          return true;
        },
        result: {
          data: {
            moveCommercialDeal: {
              __typename: 'CommercialDealPayload',
              deal: deal({ id: 'd1', stage: ST[2] }),
              errors: [],
            },
          },
        },
      },
    ]);
    await screen.findByTestId('deal-d1');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Ações de Ana Souza' }));
    expect(await screen.findByText('Mover para…')).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Novo' })).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Marcar como ganho' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Marcar como perdido' })).toBeTruthy();
    await user.click(screen.getByRole('menuitem', { name: 'Proposta' }));
    await waitFor(() => expect(sent).toEqual([{ id: 'd1', stageId: 'st-proposta' }]));
    await flush();
  });

  it('sem permissão de ganho (canWinDeal falso) o menu não oferece Marcar como ganho', async () => {
    setRole('ATTENDANT');
    access.canWinOverride = false;
    renderPage();
    await screen.findByTestId('deal-d1');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Ações de Ana Souza' }));
    await screen.findByText('Mover para…');
    expect(screen.queryByRole('menuitem', { name: 'Marcar como ganho' })).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Marcar como perdido' })).toBeTruthy();
  });

  it('?negocio=ID&acao=perder abre o diálogo de perda desse negócio', async () => {
    setRole('ATTENDANT');
    renderPage(
      [
        {
          request: { query: CommercialDealQuery },
          variableMatcher: () => true,
          result: { data: { commercialDeal: DEALS[0] } },
        },
      ],
      '/comercial/pipeline?negocio=d1&acao=perder',
    );
    await screen.findByRole('dialog', { name: /Marcar como perdido/i });
  });

  it('filtro de responsável só aparece para gerente', async () => {
    setRole('ATTENDANT');
    renderPage();
    await screen.findByTestId('deal-d1');
    expect(screen.queryByTestId('pipeline-metrics')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Filtros' }));
    expect(screen.queryByLabelText('Responsável')).toBeNull();
    expect(screen.getByLabelText('Tipo')).toBeTruthy();
  });

  it('busca e status filtram os cards e mostram o contador', async () => {
    setRole('MANAGER');
    renderPage();
    await screen.findByTestId('deal-d1');
    await userEvent.click(screen.getByRole('button', { name: 'Filtros' }));
    await userEvent.type(screen.getByLabelText('Buscar cliente'), 'bia lima');
    expect(screen.queryByTestId('deal-d1')).toBeNull();
    expect(screen.getByTestId('deal-d2')).toBeTruthy();
    expect(screen.getByTestId('pipeline-filters').textContent).toContain('1 de 2 negócios');
    await userEvent.click(screen.getByRole('button', { name: /Limpar filtros/ }));
    expect(screen.getByTestId('deal-d1')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Contratos fechados' }));
    expect(screen.queryByTestId('deal-d1')).toBeNull();
    expect(screen.queryByTestId('deal-d2')).toBeNull();
  });

  it('clicar no card abre o painel do negócio com abas, telefone e rodapé de contato', async () => {
    setRole('MANAGER');
    const lead = {
      __typename: 'CommercialLead',
      id: 'lead-ana',
      fullName: 'Ana Souza',
      phone: '(11) 99999-0000',
      email: null,
      source: 'instagram',
      notes: null,
      client: null,
      createdBy: null,
      consentAt: null,
      createdAt: '2026-11-10T12:00:00.000Z',
      openDeals: 1,
      lastInteractionAt: null,
      deals: [DEALS[0]],
      interactions: [
        {
          __typename: 'CommercialInteraction',
          id: 'i1',
          leadId: 'lead-ana',
          dealId: 'd1',
          type: 'call',
          notes: 'Contato realizado: pediu orçamento',
          occurredAt: '2026-11-20T15:00:00.000Z',
          reminderId: null,
          createdBy: { __typename: 'CommercialMember', id: 'm-1', displayName: 'Bia', roleName: 'ATTENDANT' },
        },
      ],
    };
    renderPage([
      {
        request: { query: CommercialLeadQuery },
        variableMatcher: () => true,
        maxUsageCount: 10,
        result: { data: { commercialLead: lead } },
      },
      {
        request: { query: CommercialRemindersQuery },
        variableMatcher: () => true,
        maxUsageCount: 10,
        result: {
          data: {
            commercialReminders: { __typename: 'CommercialReminderPage', total: 0, items: [] },
          },
        },
      },
      {
        request: { query: ContractPackagesQuery },
        maxUsageCount: 10,
        result: { data: { packages: [] } },
      },
    ]);
    const card = await screen.findByTestId('deal-d1');
    await userEvent.click(within(card).getByRole('button', { name: 'Abrir Ana Souza' }));
    const sheet = await screen.findByTestId('deal-sheet');
    expect(sheet.getAttribute('data-mode')).toBe('drawer');
    expect(within(sheet).getByRole('heading', { name: 'Ana Souza' })).toBeTruthy();
    expect(await within(sheet).findByText('(11) 99999-0000')).toBeTruthy();
    expect(within(sheet).getByRole('link', { name: /Ver ficha do lead/ }).getAttribute('href')).toBe(
      '/comercial/leads/lead-ana',
    );
    // O quadro continua montado por trás do painel.
    expect(screen.getByTestId('stage-st-novo')).toBeTruthy();

    // Aba Registro com contador e a interação do negócio.
    const recordTab = within(sheet).getByRole('tab', { name: /Registro/ });
    expect(recordTab.textContent).toContain('1');
    await userEvent.click(recordTab);
    expect(within(sheet).getByText('Contato realizado: pediu orçamento')).toBeTruthy();

    // Rodapé: WhatsApp abre a seção com link da conversa.
    const footer = within(sheet).getByTestId('deal-sheet-footer');
    await userEvent.click(within(footer).getByRole('button', { name: /Registrar WhatsApp/ }));
    const wa = within(sheet).getByTestId('whatsapp-log');
    expect(within(wa).getByRole('link', { name: /Abrir conversa/ }).getAttribute('href')).toBe(
      'https://wa.me/5511999990000',
    );
    expect(within(wa).getByRole('button', { name: 'Salvar registro' })).toHaveProperty('disabled', true);

    // Expandir mantém o painel e troca o modo.
    await userEvent.click(within(sheet).getByRole('button', { name: 'Expandir' }));
    expect(screen.getByTestId('deal-sheet').getAttribute('data-mode')).toBe('expanded');
  });

  it('trocar a etapa para Ganho pelo painel abre o diálogo de ganho (não move direto)', async () => {
    setRole('MANAGER');
    renderPage(
      [
        {
          request: { query: CommercialLeadQuery },
          variableMatcher: () => true,
          maxUsageCount: 10,
          result: { data: { commercialLead: null } },
        },
        {
          request: { query: CommercialRemindersQuery },
          variableMatcher: () => true,
          maxUsageCount: 10,
          result: {
            data: {
              commercialReminders: { __typename: 'CommercialReminderPage', total: 0, items: [] },
            },
          },
        },
        {
          request: { query: ContractPackagesQuery },
          maxUsageCount: 10,
          result: { data: { packages: [] } },
        },
      ],
      '/comercial/pipeline?negocio=d1',
    );
    const sheet = await screen.findByTestId('deal-sheet');
    await userEvent.selectOptions(within(sheet).getByLabelText('Etapa'), 'st-ganho');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Confirmar' }));
    await screen.findByRole('dialog', { name: /Marcar como ganho|Negócio ganho/i });
  });
});
