import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { toast } from 'sonner';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { MODULE_IDS } from '@/features/access/modules';
import { accessWithout } from '@/features/access/__tests__/access-fixture';
import {
  UpdateAppointmentStatusMutation,
  type AppointmentData,
} from '../api/appointments.api';
import { AppointmentDetailsDialog } from '../components/calendar/AppointmentDetailsDialog';

vi.mock('@/config/features', () => ({ isPathEnabled: () => true }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const base: AppointmentData = {
  id: 'a1',
  professionalId: 'p1',
  clientId: 'c1',
  serviceId: 's1',
  serviceVariantId: null,
  comandaId: 'cm1',
  comandaCode: 'C-0001',
  comandaStatus: 'open',
  depositAmount: '50.00',
  startsAt: new Date(2026, 10, 4, 10).toISOString(),
  endsAt: new Date(2026, 10, 4, 11).toISOString(),
  status: 'scheduled',
  notes: null,
  cancelReason: null,
  cancelReasonTag: null,
  cancelledAt: null,
  bridalGroupId: 'g1',
  client: { id: 'c1', fullName: 'Ana Paula' },
  professional: { id: 'p1', displayName: 'Bia' },
  service: { id: 's1', name: 'Corte' },
};

const ITEMS = ['agenda', 'fin-comandas', 'noivas'];

function setModules(off: readonly string[]) {
  useAuthStore
    .getState()
    .setAccess(accessWithout([], ITEMS, MODULE_IDS.filter((m) => !off.includes(m))));
}

const completeMock: MockedResponse = {
  request: {
    query: UpdateAppointmentStatusMutation,
    variables: { input: { id: 'a1', status: 'completed' } },
  },
  result: { data: { updateAppointmentStatus: { appointment: null, errors: [] } } },
};

function renderDialog(
  over: Partial<AppointmentData> = {},
  opts: { canWrite?: boolean; mocks?: MockedResponse[] } = {},
) {
  const onChanged = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <MockedProvider mocks={opts.mocks ?? []} addTypename={false}>
      <MemoryRouter>
        <AppointmentDetailsDialog
          appointment={{ ...base, ...over }}
          open
          onOpenChange={onOpenChange}
          canWrite={opts.canWrite ?? true}
          onChanged={onChanged}
        />
      </MemoryRouter>
    </MockedProvider>,
  );
  return { onChanged, onOpenChange };
}

describe('AppointmentDetailsDialog por módulo (fase 13)', () => {
  afterEach(() => {
    useAuthStore.getState().clearSession();
    vi.clearAllMocks();
  });

  it('Comanda desligada esconde sinal, comanda e o aviso de fechar a comanda', () => {
    setModules(['comanda', 'comissoes']);
    renderDialog({ status: 'in_progress' });
    expect(screen.queryByText('Sinal')).toBeNull();
    expect(screen.queryByTestId('appointment-comanda-code')).toBeNull();
    expect(screen.queryByText('Para encerrar o atendimento, feche a comanda.')).toBeNull();
    expect(screen.queryByTestId('appointment-open-comanda')).toBeNull();
    expect(screen.queryByTestId('appointment-finish-comanda')).toBeNull();
  });

  it('Comanda desligada: Concluir atendimento envia completed e fecha', async () => {
    setModules(['comanda', 'comissoes']);
    const { onChanged, onOpenChange } = renderDialog({}, { mocks: [completeMock] });
    await userEvent.click(screen.getByTestId('appointment-complete'));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Atendimento concluído.'));
    expect(onChanged).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it.each(['confirmed', 'in_progress'])('Comanda desligada: concluir aparece em %s', (status) => {
    setModules(['comanda', 'comissoes']);
    renderDialog({ status });
    expect(screen.getByTestId('appointment-complete')).toHaveTextContent('Concluir atendimento');
  });

  it.each(['completed', 'cancelled'])('Comanda desligada: sem concluir em %s', (status) => {
    setModules(['comanda', 'comissoes']);
    renderDialog({ status });
    expect(screen.queryByTestId('appointment-complete')).toBeNull();
  });

  it('Comanda desligada sem permissão de escrita: sem concluir', () => {
    setModules(['comanda', 'comissoes']);
    renderDialog({}, { canWrite: false });
    expect(screen.queryByTestId('appointment-complete')).toBeNull();
  });

  it('Comanda ligada: sem concluir e com comanda e sinal como antes', () => {
    setModules([]);
    renderDialog();
    expect(screen.queryByTestId('appointment-complete')).toBeNull();
    expect(screen.getByTestId('appointment-comanda-code')).toHaveTextContent('C-0001');
    expect(screen.getByText('Sinal')).toBeInTheDocument();
    expect(screen.getByTestId('appointment-open-comanda')).toBeInTheDocument();
  });

  it('Eventos desligado esconde o link do grupo de noivas', () => {
    setModules(['eventos', 'contratos']);
    renderDialog();
    expect(screen.queryByTestId('appointment-open-group')).toBeNull();
  });

  it('Eventos ligado mostra o link do grupo de noivas', () => {
    setModules([]);
    renderDialog();
    expect(screen.getByTestId('appointment-open-group')).toBeInTheDocument();
  });
});
