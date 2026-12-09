import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter } from 'react-router-dom';
import { MembersQuery } from '@/features/catalog/api/members.api';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { AppointmentsQuery, TimeBlocksQuery } from '../api/appointments.api';
import { SchedulePage } from '../pages/SchedulePage';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

// Quick 261209-agd: a agenda abre duas horas antes do primeiro atendimento do dia,
// em vez de ficar sempre nas 07:00.

const at = (day: Date, h: number, m = 0) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m).toISOString();

const DAY = new Date(2026, 11, 9);
const NEXT = new Date(2026, 11, 10);

const appointment = (id: string, day: Date, hour: number) => ({
  __typename: 'Appointment',
  id,
  professionalId: 'p1',
  clientId: `c-${id}`,
  serviceId: 's1',
  serviceVariantId: null,
  comandaId: null,
  comandaCode: null,
  comandaStatus: null,
  depositAmount: '0.00',
  startsAt: at(day, hour),
  endsAt: at(day, hour + 1),
  status: 'scheduled',
  notes: null,
  cancelReason: null,
  cancelReasonTag: null,
  cancelledAt: null,
  bridalGroupId: null,
  bridalGroupName: null,
  bridalEventKind: null,
  bridalRole: null,
  purpose: null,
  client: { __typename: 'Client', id: `c-${id}`, fullName: `Cliente ${id}` },
  professional: { __typename: 'Member', id: 'p1', displayName: 'Bia Souza' },
  service: {
    __typename: 'Service',
    id: 's1',
    name: 'Corte',
    defaultDurationMinutes: 60,
    category: { __typename: 'ServiceCategory', id: 'cat1', name: 'Cabelo' },
  },
});

function renderAgenda(all: ReturnType<typeof appointment>[], url = '/agenda?data=2026-12-09&visao=day') {
  useAuthStore.setState({ roleName: 'ADMIN', memberId: 'x' });
  const members = [
    {
      id: 'p1',
      displayName: 'Bia Souza',
      email: 'p1@x.com',
      roleName: 'PROFESSIONAL',
      seniorityTier: null,
      isProfessional: true,
      isFixed: false,
      servesBridal: false,
    },
  ];
  const mocks: MockedResponse[] = [
    { request: { query: MembersQuery }, result: { data: { members } }, maxUsageCount: 20 },
    {
      request: { query: AppointmentsQuery },
      variableMatcher: () => true,
      result: (vars: { startsAt: string; endsAt: string }) => ({
        data: {
          appointments: all.filter(
            (a) =>
              new Date(a.startsAt) >= new Date(vars.startsAt) &&
              new Date(a.startsAt) < new Date(vars.endsAt),
          ),
        },
      }),
      maxUsageCount: 20,
    },
    {
      request: { query: TimeBlocksQuery },
      variableMatcher: () => true,
      result: { data: { timeBlocks: [] } },
      maxUsageCount: 20,
    },
  ];
  return render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter initialEntries={[url]}>
        <SchedulePage />
      </MemoryRouter>
    </MockedProvider>,
  );
}

afterEach(cleanup);

describe('agenda: rolagem inicial (quick 261209-agd)', () => {
  it('dia que começa às 14:00 abre nas 12:00', async () => {
    renderAgenda([appointment('a1', DAY, 14), appointment('a2', DAY, 16)]);
    await screen.findByTestId('appointment-card-a1');
    // 12:00 é o slot 10 a partir das 07:00; linha "M" tem 48px.
    await waitFor(() => {
      expect(screen.getByTestId('schedule-scroll').scrollTop).toBe(480);
    });
  });

  it('primeiro atendimento cedo mantém a grade no topo', async () => {
    renderAgenda([appointment('a1', DAY, 9)]);
    await screen.findByTestId('appointment-card-a1');
    expect(screen.getByTestId('schedule-scroll').scrollTop).toBe(0);
  });

  it('dia sem atendimento não mexe na rolagem da usuária', async () => {
    renderAgenda([]);
    await screen.findByTestId('day-grid');
    const box = screen.getByTestId('schedule-scroll');
    box.scrollTop = 300;
    await act(async () => {});
    expect(box.scrollTop).toBe(300);
  });

  it('depois de abrir, rolar à mão não é desfeito por um filtro', async () => {
    renderAgenda([appointment('a1', DAY, 14)]);
    await screen.findByTestId('appointment-card-a1');
    const box = screen.getByTestId('schedule-scroll');
    await waitFor(() => expect(box.scrollTop).toBe(480));
    box.scrollTop = 100;
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar filtros' }));
    fireEvent.change(screen.getByPlaceholderText(/cliente/i), {
      target: { value: 'Cliente a1' },
    });
    await act(async () => {});
    expect(box.scrollTop).toBe(100);
  });

  it('trocar de dia recalcula a abertura', async () => {
    renderAgenda([appointment('a1', DAY, 9), appointment('a2', NEXT, 15)]);
    await screen.findByTestId('appointment-card-a1');
    const box = screen.getByTestId('schedule-scroll');
    expect(box.scrollTop).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }));
    await screen.findByTestId('appointment-card-a2');
    // 15:00 - 2h = 13:00 → slot 12.
    await waitFor(() => expect(box.scrollTop).toBe(576));
  });
});
