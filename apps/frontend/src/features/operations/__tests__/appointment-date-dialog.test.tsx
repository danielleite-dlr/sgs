import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MockedProvider } from '@apollo/client/testing';
import { ChangeAppointmentDateMutation, type AppointmentData } from '../api/appointments.api';
import { AppointmentDetailsDialog } from '../components/calendar/AppointmentDetailsDialog';

// Quick 261217-dat: mudar o dia do atendimento sem cancelar e recriar.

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
  startsAt: new Date(2026, 11, 18, 16, 0).toISOString(),
  endsAt: new Date(2026, 11, 18, 17, 0).toISOString(),
  status: 'scheduled',
  notes: null,
  cancelReason: null,
  cancelReasonTag: null,
  cancelledAt: null,
  client: { id: 'c1', fullName: 'Michele Firmino' },
  professional: { id: 'p1', displayName: 'Camila' },
  service: { id: 's1', name: 'Maquiagem social' },
};

const comComanda: AppointmentData = {
  ...base,
  comandaId: 'k1',
  comandaCode: 'C-2026-112',
  comandaStatus: 'open',
};

function dateMock(
  input: { date: string; wholeVisit: boolean },
  result: { errors: unknown[] } = { errors: [] },
) {
  return {
    request: {
      query: ChangeAppointmentDateMutation,
      variables: { input: { id: 'a1', ...input } },
    },
    result: {
      data: {
        changeAppointmentDate: {
          appointment:
            result.errors.length > 0
              ? null
              : {
                  ...base,
                  __typename: 'Appointment',
                  startsAt: new Date(2026, 11, 19, 16, 0).toISOString(),
                  endsAt: new Date(2026, 11, 19, 17, 0).toISOString(),
                  client: { ...base.client, __typename: 'Client' },
                  professional: { ...base.professional, __typename: 'Member' },
                  service: {
                    ...base.service,
                    __typename: 'Service',
                    defaultDurationMinutes: 60,
                    category: null,
                  },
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
  mocks = [] as ReturnType<typeof dateMock>[],
  onChanged = vi.fn(),
  onOpenChange = vi.fn(),
} = {}) {
  render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter>
        <AppointmentDetailsDialog
          appointment={appointment}
          open
          onOpenChange={onOpenChange}
          canWrite={canWrite}
          onChanged={onChanged}
        />
      </MemoryRouter>
    </MockedProvider>,
  );
  return { onChanged, onOpenChange };
}

async function digitar(data: string) {
  const campo = screen.getByTestId('appointment-date');
  await userEvent.clear(campo);
  await userEvent.type(campo, data);
}

describe('mudar a data no detalhe do agendamento', () => {
  it('abre com a data atual e nada a salvar', () => {
    renderDialog();
    expect(screen.getByTestId('appointment-date')).toHaveValue('18/12/2026');
    expect(screen.getByTestId('appointment-date-save')).toBeDisabled();
    expect(screen.getByTestId('appointment-date-hint')).toHaveTextContent(
      'Continua às 16:00, com Camila.',
    );
  });

  it('sem comanda não oferece levar a visita junto', () => {
    renderDialog();
    expect(screen.queryByTestId('appointment-date-whole-visit')).toBeNull();
  });

  it('com comanda, leva a visita junto por padrão', async () => {
    const { onChanged, onOpenChange } = renderDialog({
      appointment: comComanda,
      mocks: [dateMock({ date: '2026-12-19', wholeVisit: true })],
    });
    expect(screen.getByTestId('appointment-date-whole-visit')).toBeChecked();
    await digitar('19/12/2026');
    await userEvent.click(screen.getByTestId('appointment-date-save'));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(toasts.success).toHaveBeenCalledWith('Atendimento movido para 19/12/2026.');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('desmarcando a caixa, só este atendimento muda', async () => {
    const { onChanged } = renderDialog({
      appointment: comComanda,
      mocks: [dateMock({ date: '2026-12-19', wholeVisit: false })],
    });
    await userEvent.click(screen.getByTestId('appointment-date-whole-visit'));
    await digitar('19/12/2026');
    await userEvent.click(screen.getByTestId('appointment-date-save'));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it('data incompleta ou inexistente não deixa salvar', async () => {
    renderDialog();
    await digitar('31/02/2027');
    expect(screen.getByTestId('appointment-date-hint')).toHaveTextContent(
      'Informe a data no formato dd/mm/aaaa.',
    );
    expect(screen.getByTestId('appointment-date-save')).toBeDisabled();
  });

  it('erro do servidor aparece e o painel continua aberto', async () => {
    const { onChanged, onOpenChange } = renderDialog({
      mocks: [
        dateMock(
          { date: '2026-12-19', wholeVisit: false },
          {
            errors: [
              {
                __typename: 'UserError',
                code: 'SLOT_TAKEN',
                message: 'Horário já reservado por outra pessoa — escolha outro slot',
                field: 'startsAt',
              },
            ],
          },
        ),
      ],
    });
    await digitar('19/12/2026');
    await userEvent.click(screen.getByTestId('appointment-date-save'));
    await waitFor(() =>
      expect(toasts.error).toHaveBeenCalledWith(
        'Horário já reservado por outra pessoa — escolha outro slot',
      ),
    );
    expect(onChanged).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(screen.getByTestId('appointment-date-edit')).toBeInTheDocument();
  });

  it('sem permissão de escrita, ou atendimento concluído, não aparece', () => {
    const { unmount } = render(
      <MockedProvider>
        <MemoryRouter>
          <AppointmentDetailsDialog
            appointment={base}
            open
            onOpenChange={vi.fn()}
            canWrite={false}
            onChanged={vi.fn()}
          />
        </MemoryRouter>
      </MockedProvider>,
    );
    expect(screen.queryByTestId('appointment-date-edit')).toBeNull();
    unmount();
    renderDialog({ appointment: { ...base, status: 'completed' } });
    expect(screen.queryByTestId('appointment-date-edit')).toBeNull();
  });
});
