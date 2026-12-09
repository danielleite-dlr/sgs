import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MockedProvider } from '@apollo/client/testing';
import {
  UpdateAppointmentDurationMutation,
  type AppointmentData,
} from '../api/appointments.api';
import { AppointmentDetailsDialog } from '../components/calendar/AppointmentDetailsDialog';

vi.mock('@/config/features', () => ({ isPathEnabled: () => false }));
const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast: toasts }));

const base: AppointmentData = {
  id: 'a1',
  professionalId: 'p1',
  clientId: 'c1',
  serviceId: 's1',
  serviceVariantId: null,
  comandaId: null,
  comandaCode: null,
  comandaStatus: null,
  depositAmount: '0.00',
  startsAt: new Date(2026, 11, 9, 10, 0).toISOString(),
  endsAt: new Date(2026, 11, 9, 11, 0).toISOString(),
  status: 'scheduled',
  notes: null,
  cancelReason: null,
  cancelReasonTag: null,
  cancelledAt: null,
  client: { id: 'c1', fullName: 'Ana Paula' },
  professional: { id: 'p1', displayName: 'Bia' },
  service: { id: 's1', name: 'Corte' },
};

function durationMock(durationMinutes: number, result: { errors: unknown[] }) {
  return {
    request: {
      query: UpdateAppointmentDurationMutation,
      variables: { input: { id: 'a1', durationMinutes } },
    },
    result: {
      data: {
        updateAppointmentDuration: {
          appointment:
            result.errors.length > 0
              ? null
              : {
                  ...base,
                  __typename: 'Appointment',
                  endsAt: new Date(2026, 11, 9, 10, durationMinutes).toISOString(),
                  client: { ...base.client, __typename: 'Client' },
                  professional: { ...base.professional, __typename: 'Member' },
                  service: { ...base.service, __typename: 'Service', defaultDurationMinutes: 60, category: null },
                  bridalGroupId: null,
                  bridalGroupName: null,
                  bridalEventKind: null,
                  bridalRole: null,
                  purpose: null,
                },
          errors: result.errors,
        },
      },
    },
  };
}

function renderDialog({
  canWrite = true,
  appointment = base,
  mocks = [] as ReturnType<typeof durationMock>[],
  onChanged = vi.fn(),
} = {}) {
  render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter>
        <AppointmentDetailsDialog
          appointment={appointment}
          open
          onOpenChange={vi.fn()}
          canWrite={canWrite}
          onChanged={onChanged}
        />
      </MemoryRouter>
    </MockedProvider>,
  );
  return { onChanged };
}

describe('ajuste da duração no detalhe do agendamento', () => {
  it('mostra a duração que está valendo', () => {
    renderDialog();
    expect(screen.getByText('Duração')).toBeInTheDocument();
    expect(screen.getByTestId('appointment-duration-input')).toHaveValue('60');
    expect(screen.getByTestId('appointment-duration-hint')).toHaveTextContent('Termina às 11:00');
    // Sem mudança nenhuma não há o que salvar.
    expect(screen.getByTestId('appointment-duration-save')).toBeDisabled();
  });

  it('o atalho de 40 min preenche o campo e avisa o novo fim', async () => {
    renderDialog();
    await userEvent.click(screen.getByTestId('appointment-duration-preset-40'));
    expect(screen.getByTestId('appointment-duration-input')).toHaveValue('40');
    expect(screen.getByTestId('appointment-duration-hint')).toHaveTextContent('Termina às 10:40');
    expect(screen.getByTestId('appointment-duration-save')).toBeEnabled();
  });

  it('salva os minutos digitados e recarrega a agenda', async () => {
    const { onChanged } = renderDialog({ mocks: [durationMock(40, { errors: [] })] });
    await userEvent.clear(screen.getByTestId('appointment-duration-input'));
    await userEvent.type(screen.getByTestId('appointment-duration-input'), '40');
    await userEvent.click(screen.getByTestId('appointment-duration-save'));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(toasts.success).toHaveBeenCalledWith('Duração ajustada para 40 min.');
  });

  it('erro do servidor aparece e o painel continua aberto', async () => {
    const { onChanged } = renderDialog({
      mocks: [
        durationMock(120, {
          errors: [
            {
              __typename: 'UserError',
              code: 'SLOT_TAKEN',
              message: 'Horário já reservado por outra pessoa — escolha outro slot',
              field: 'startsAt',
            },
          ],
        }),
      ],
    });
    await userEvent.clear(screen.getByTestId('appointment-duration-input'));
    await userEvent.type(screen.getByTestId('appointment-duration-input'), '120');
    await userEvent.click(screen.getByTestId('appointment-duration-save'));
    await waitFor(() =>
      expect(toasts.error).toHaveBeenCalledWith(
        'Horário já reservado por outra pessoa — escolha outro slot',
      ),
    );
    expect(onChanged).not.toHaveBeenCalled();
    expect(screen.getByTestId('appointment-duration-edit')).toBeInTheDocument();
  });

  it('duração fora da faixa não deixa salvar', async () => {
    renderDialog();
    await userEvent.clear(screen.getByTestId('appointment-duration-input'));
    await userEvent.type(screen.getByTestId('appointment-duration-input'), '4');
    expect(screen.getByTestId('appointment-duration-hint')).toHaveTextContent(
      'Informe de 5 a 720 minutos.',
    );
    expect(screen.getByTestId('appointment-duration-save')).toBeDisabled();
  });

  it('sem permissão de escrita não aparece o ajuste', () => {
    renderDialog({ canWrite: false });
    expect(screen.queryByTestId('appointment-duration-edit')).toBeNull();
  });

  it('atendimento concluído não oferece o ajuste', () => {
    renderDialog({ appointment: { ...base, status: 'completed' } });
    expect(screen.queryByTestId('appointment-duration-edit')).toBeNull();
  });
});
