import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter } from 'react-router-dom';
import { ProfessionalsForServiceQuery } from '@/features/operations/api/appointments.api';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import {
  ConfirmBridalScheduleMutation,
  SuggestBridalScheduleMutation,
} from '../api/ai-schedule.api';
import { ResetBridalEventScheduleMutation } from '../api/bridal.api';
import { AiSuggestionPanel } from '../components/AiSuggestionPanel';
import { group, member } from './bridal-fixtures';

const g = group({
  id: 'g1',
  members: [
    member({ id: 'm1', role: 'bride', clientName: 'Ana', coveredByContract: true }),
    member({ id: 'm2', clientName: 'Bia' }),
  ],
});

// 7 itens: cada um em horário próprio, profissionais p1 e p2 alternados
function item(i: number, prof: string) {
  const start = new Date(Date.UTC(2026, 11, 5, 11 + i, 0)); // 08:00 + i h em São Paulo
  return {
    __typename: 'AiScheduleItem',
    personRef: `r${i}`,
    groupMemberId: i % 2 === 0 ? 'm1' : 'm2',
    personLabel: i % 2 === 0 ? 'Ana' : 'Bia',
    role: 'bride',
    serviceId: 'sv1',
    serviceName: 'Maquiagem',
    professionalId: prof,
    professionalName: prof === 'p1' ? 'Paula' : 'Paulo',
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + 60 * 60_000).toISOString(),
    professionalIsFixed: true,
  };
}
const items = Array.from({ length: 7 }, (_, i) => item(i, i % 2 === 0 ? 'p1' : 'p2'));

function suggestMock(
  over: { items?: unknown[]; unscheduled?: unknown[]; warnings?: string[] } = {},
): MockedResponse {
  return {
    request: { query: SuggestBridalScheduleMutation },
    variableMatcher: () => true,
    result: {
      data: {
        suggestBridalSchedule: {
          __typename: 'AiScheduleSuggestionPayload',
          errors: [],
          suggestion: {
            __typename: 'AiScheduleSuggestion',
            id: 's1',
            source: 'heuristic',
            model: null,
            cached: false,
            fallbackReason: 'NO_API_KEY',
            items: over.items ?? items,
            unscheduled: over.unscheduled ?? [],
            warnings: over.warnings ?? [],
            dayStart: '2026-12-05T10:00:00.000Z',
            dayEnd: '2026-12-05T22:00:00.000Z',
            readyBy: '2026-12-05T17:00:00.000Z',
            companionReadyBy: '2026-12-05T16:00:00.000Z',
          },
        },
      },
    },
  };
}

const profsMock: MockedResponse = {
  request: { query: ProfessionalsForServiceQuery },
  variableMatcher: () => true,
  maxUsageCount: 20,
  result: {
    data: {
      professionalsForService: [
        { __typename: 'Member', id: 'p1', displayName: 'Paula', isFixed: true },
        { __typename: 'Member', id: 'p2', displayName: 'Paulo', isFixed: true },
      ],
    },
  },
};

/** Quick 261218-rfz: grupo que já tem agenda do evento (o painel vira tabela). */
const appointment = (id: string, over: Record<string, unknown> = {}) => ({
  __typename: 'BridalAppointment',
  id,
  groupMemberId: 'm1',
  clientName: 'Ana',
  serviceName: 'Maquiagem',
  professionalId: 'p1',
  professionalName: 'Paula',
  startsAt: '2026-12-05T11:00:00.000Z',
  endsAt: '2026-12-05T12:00:00.000Z',
  status: 'scheduled',
  purpose: 'event',
  covered: false,
  comandaId: null,
  comandaStatus: null,
  ...over,
});

const scheduled = group({
  id: 'g1',
  members: g.members,
  appointments: [appointment('a1'), appointment('a2', { id: 'a2', clientName: 'Bia' })],
});

function resetMock(errors: unknown[] = []): MockedResponse {
  return {
    request: { query: ResetBridalEventScheduleMutation },
    variableMatcher: () => true,
    result: {
      data: {
        resetBridalEventSchedule: {
          __typename: 'BridalGroupPayload',
          group: null,
          errors,
        },
      },
    },
  };
}

function renderScheduled(mocks: MockedResponse[], onScheduled = () => undefined) {
  return render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter>
        <AiSuggestionPanel group={scheduled} onScheduled={onScheduled} />
      </MemoryRouter>
    </MockedProvider>,
  );
}

function renderPanel(extra: MockedResponse[] = [], suggest: MockedResponse = suggestMock()) {
  return render(
    <MockedProvider mocks={[suggest, profsMock, ...extra]}>
      <MemoryRouter>
        <AiSuggestionPanel group={g} onScheduled={() => undefined} />
      </MemoryRouter>
    </MockedProvider>,
  );
}

afterEach(() => {
  useAuthStore.setState({ roleName: null });
});

describe('AiSuggestionPanel', () => {
  it('ATTENDANT não vê o botão "Sugerir agenda IA"', () => {
    useAuthStore.setState({ roleName: 'ATTENDANT' });
    renderPanel();
    expect(screen.queryByText('Sugerir agenda IA')).not.toBeInTheDocument();
    expect(screen.getByText('Nada é gravado na agenda até você confirmar.')).toBeInTheDocument();
  });

  it('mostra a origem simples, edita, bloqueia conflito e confirma com 7 itens', async () => {
    useAuthStore.setState({ roleName: 'MANAGER' });
    let sentItems: unknown[] | null = null;
    renderPanel([
      {
        request: { query: ConfirmBridalScheduleMutation },
        variableMatcher: (v) => {
          sentItems = (v as { input: { items: unknown[] } }).input.items;
          return true;
        },
        result: {
          data: {
            confirmBridalSchedule: {
              __typename: 'BridalSchedulePayload',
              appointmentIds: [],
              group: null,
              errors: [
                {
                  __typename: 'UserError',
                  code: 'INVALID_PROPOSAL',
                  message: 'x',
                  field: null,
                },
              ],
            },
          },
        },
      },
    ]);
    fireEvent.click(screen.getByTestId('ai-suggest'));
    expect(await screen.findByText('IA não configurada — sugestão simples.')).toBeInTheDocument();
    expect(screen.getAllByTestId(/^schedule-row-\d+$/)).toHaveLength(7);

    // linha 1 (Paulo, 09:00) passa para Paula e para 08:30: sobrepõe a linha 0 (Paula 08:00-09:00)
    await waitFor(() =>
      expect(screen.getByTestId('row-1-prof').querySelectorAll('option').length).toBeGreaterThan(2),
    );
    const confirmBtn = screen.getByTestId('ai-confirm');
    expect(confirmBtn).toBeEnabled();
    fireEvent.change(screen.getByTestId('row-1-prof'), { target: { value: 'p1' } });
    fireEvent.change(screen.getByTestId('row-1-start'), { target: { value: '08:30' } });
    expect(confirmBtn).toBeDisabled();
    expect(screen.getAllByText(/Conflito com a linha/).length).toBeGreaterThan(0);

    // desfaz
    fireEvent.change(screen.getByTestId('row-1-prof'), { target: { value: 'p2' } });
    expect(confirmBtn).toBeEnabled();

    fireEvent.click(confirmBtn);
    await waitFor(() =>
      expect(screen.getByTestId('ai-errors')).toHaveTextContent('A proposta de agenda não é válida'),
    );
    expect(sentItems).toHaveLength(7);
    // a edição continua na tela
    expect(screen.getAllByTestId(/^schedule-row-\d+$/)).toHaveLength(7);
  });

  it('D-12: item com profissional não fixa mostra o selo "Não fixa"', async () => {
    useAuthStore.setState({ roleName: 'MANAGER' });
    renderPanel(
      [],
      suggestMock({ items: [{ ...item(0, 'p1') }, { ...item(1, 'p2'), professionalIsFixed: false }] }),
    );
    fireEvent.click(screen.getByTestId('ai-suggest'));
    expect(await screen.findAllByTestId('ai-item-not-fixed')).toHaveLength(1);
    expect(screen.getByTestId('ai-not-fixed-list')).toHaveTextContent('Paulo');
  });

  it('D-16: "Não coube" mostra cada motivo em português e o limite das acompanhantes', async () => {
    useAuthStore.setState({ roleName: 'MANAGER' });
    const u = (id: string, label: string, reason: string | null) => ({
      __typename: 'AiScheduleUnscheduled',
      groupMemberId: id,
      personLabel: label,
      serviceId: 'sv1',
      serviceName: 'Maquiagem',
      reason,
    });
    renderPanel(
      [],
      suggestMock({
        unscheduled: [
          u('m1', 'Ana', 'NO_ELIGIBLE_PROFESSIONAL'),
          u('m2', 'Bia', 'NO_FREE_PROFESSIONAL_BEFORE_LIMIT'),
          u('m3', 'Cris', null),
        ],
        warnings: ['Bia atendida 30 min antes do make-off'],
      }),
    );
    fireEvent.click(screen.getByTestId('ai-suggest'));
    const box = await screen.findByTestId('ai-unscheduled');
    expect(box).toHaveTextContent('Não coube');
    expect(box).toHaveTextContent('Ana — Maquiagem: nenhuma profissional elegível');
    expect(box).toHaveTextContent('Bia — Maquiagem: sem profissional livre a tempo do make-off');
    expect(box).toHaveTextContent('Cris — Maquiagem: não coube no horário');
    expect(box).toHaveTextContent('Clientes comuns não são remarcadas');
    // 16:00Z = 13:00 em São Paulo
    expect(screen.getByTestId('ai-companion-ready')).toHaveTextContent('Acompanhantes prontas até 13:00');
    expect(screen.getByText('Bia atendida 30 min antes do make-off')).toBeInTheDocument();
  });

  it('"Montar manualmente" lista só os serviços do evento (sem duplicar o teste)', () => {
    useAuthStore.setState({ roleName: 'MANAGER' });
    const svc = (id: string, serviceId: string, serviceName: string, purpose: string) => ({
      __typename: 'BridalMemberService',
      id,
      serviceId,
      serviceName,
      durationMinutes: 60,
      purpose,
    });
    const withTrial = group({
      id: 'g2',
      members: [
        member({
          id: 'm1',
          role: 'bride',
          clientName: 'Ana',
          services: [
            svc('s1', 'make', 'Maquiagem', 'event'),
            svc('s2', 'hair', 'Penteado', 'event'),
            svc('s3', 'make', 'Maquiagem', 'trial'),
            svc('s4', 'hair', 'Penteado', 'trial'),
          ],
        }),
      ],
    });
    render(
      <MockedProvider mocks={[profsMock]}>
        <MemoryRouter>
          <AiSuggestionPanel group={withTrial} onScheduled={() => undefined} />
        </MemoryRouter>
      </MockedProvider>,
    );
    fireEvent.click(screen.getByTestId('ai-manual'));
    expect(screen.getAllByTestId(/^schedule-row-\d+$/)).toHaveLength(2);
  });

  it('261218-rfz: grupo com agenda mostra "Refazer agenda com IA" e refaz depois de confirmar', async () => {
    useAuthStore.setState({ roleName: 'MANAGER' });
    let refetched = 0;
    renderScheduled([resetMock()], () => {
      refetched += 1;
    });
    // o painel está no estado tabela: sem os botões de montar
    expect(screen.queryByTestId('ai-suggest')).not.toBeInTheDocument();
    expect(screen.getByText('2 atendimentos na agenda do evento.')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('ai-reset'));
    expect(await screen.findByTestId('ai-reset-dialog')).toHaveTextContent(
      'Os 2 atendimentos do evento são cancelados',
    );
    fireEvent.click(screen.getByTestId('ai-reset-confirm'));
    await waitFor(() => expect(refetched).toBe(1));
  });

  it('261218-rfz: erro do servidor fica na tela e a agenda não some', async () => {
    useAuthStore.setState({ roleName: 'MANAGER' });
    let refetched = 0;
    renderScheduled(
      [
        resetMock([
          {
            __typename: 'UserError',
            code: 'COMANDA_HAS_PAYMENTS',
            message: 'Remova os pagamentos da comanda antes de cancelar.',
            field: null,
          },
        ]),
      ],
      () => {
        refetched += 1;
      },
    );
    fireEvent.click(screen.getByTestId('ai-reset'));
    fireEvent.click(await screen.findByTestId('ai-reset-confirm'));
    await waitFor(() =>
      expect(screen.getByTestId('ai-errors')).toHaveTextContent('Remova os pagamentos'),
    );
    expect(refetched).toBe(0);
    expect(screen.getByTestId('appt-a1')).toBeInTheDocument();
  });

  it('261218-rfz: ATENDENTE vê "Refazer agenda" (sem IA) e PROFISSIONAL não vê botão', () => {
    useAuthStore.setState({ roleName: 'ATTENDANT' });
    const att = renderScheduled([]);
    expect(screen.getByTestId('ai-reset')).toHaveTextContent('Refazer agenda');
    expect(screen.queryByText('Refazer agenda com IA')).not.toBeInTheDocument();
    att.unmount();

    useAuthStore.setState({ roleName: 'PROFESSIONAL' });
    renderScheduled([]);
    expect(screen.queryByTestId('ai-reset')).not.toBeInTheDocument();
  });
});
