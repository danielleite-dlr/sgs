import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import type { AdminClient } from '../api/admin.api';
import type { AdminGroup, AdminModulePreview } from '../api/admin-groups.api';
import { MODULES } from './admin-fixtures';

const setModule = vi.fn();
const setGroup = vi.fn();
const loadPreview = vi.fn();
const createClient = vi.fn();
let clients: AdminClient[] = [];
const PREVIEW: { adminModuleChangePreview: AdminModulePreview } = {
  adminModuleChangePreview: {
    affectedOrgCount: 1,
    turningOff: ['contratos'],
    turningOn: [],
    cascaded: [],
    hidden: [
      {
        organizationId: 'org-1',
        tradeName: 'Studio JS',
        message:
          'A Studio JS tem 14 contratos. Ficam ocultos, nada é apagado. Ao religar, volta tudo.',
      },
    ],
    hiddenMoreCount: 0,
    dependencyError: null,
  },
};

const STUDIO: AdminGroup = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Studio de noivas',
  enabledModules: ['comanda', 'financeiro', 'comissoes', 'eventos', 'contratos'],
  orgCount: 3,
};
const CLINICA: AdminGroup = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'Clínica',
  enabledModules: ['comanda', 'financeiro'],
  orgCount: 0,
};

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('../api/admin-groups.api', () => ({
  useAdminGroupsQuery: () => ({ data: { adminGroups: [STUDIO, CLINICA] }, loading: false }),
  useAdminModulesQuery: () => ({ data: { adminModules: MODULES } }),
  useAdminSetOrganizationModuleMutation: () => [setModule, { loading: false }],
  useAdminSetOrganizationGroupMutation: () => [setGroup, { loading: false }],
  useAdminModuleChangePreviewLazyQuery: () => [
    loadPreview,
    { data: PREVIEW, loading: false, error: undefined },
  ],
}));

vi.mock('../api/admin.api', () => ({
  useAdminClientsQuery: () => ({ data: { adminClients: clients }, loading: false }),
  useAdminCreateClientMutation: () => [createClient, { loading: false }],
  useAdminUpdateClientMutation: () => [vi.fn(), { loading: false }],
  useAdminSetClientStatusMutation: () => [vi.fn()],
  useAdminResetClientPasswordMutation: () => [vi.fn()],
  useAdminSwitchToClientMutation: () => [vi.fn()],
}));

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({ logout: vi.fn(), enterClient: vi.fn() }),
}));

const { ClientModulesSection } = await import('../components/ClientModulesSection');
const { AdminClientsPage } = await import('../pages/AdminClientsPage');

function client(over: Partial<AdminClient> = {}): AdminClient {
  return {
    organizationId: 'org-1',
    tradeName: 'Studio JS',
    legalName: 'Studio JS Ltda',
    email: 'studio@js.com',
    phone: null,
    subdomain: 'studio-js',
    status: 'active',
    createdAt: '2026-12-01T00:00:00Z',
    ownerUserId: 'u1',
    ownerName: 'Jessica',
    ownerEmail: 'jessica@js.com',
    ownerLastLoginAt: null,
    ownerMustChangePassword: false,
    memberCount: 3,
    groupId: STUDIO.id,
    groupName: STUDIO.name,
    // comercial ligado só para a empresa (exceção); produtos fora do grupo e desligado
    effectiveModules: ['comanda', 'financeiro', 'comissoes', 'eventos', 'contratos', 'comercial'],
    moduleExceptions: [{ moduleId: 'comercial', enabled: true }],
    ...over,
  };
}

const renderPage = () =>
  render(
    <MemoryRouter>
      <AdminClientsPage />
    </MemoryRouter>,
  );

const ok = (key: string) => ({
  data: { [key]: { client: null, cascaded: [], errors: [] } },
});

beforeEach(() => {
  setModule.mockReset().mockResolvedValue(ok('adminSetOrganizationModule'));
  setGroup.mockReset().mockResolvedValue(ok('adminSetOrganizationGroup'));
  loadPreview.mockReset();
  createClient.mockReset();
  clients = [client()];
  useAuthStore.setState({ isPlatformMaster: false });
});
afterEach(() => cleanup());

describe('ClientModulesSection', () => {
  it('mostra o grupo, os 8 módulos no estado efetivo e a etiqueta exceção', () => {
    render(<ClientModulesSection client={client()} />);
    expect(screen.getByLabelText('Grupo')).toHaveValue(STUDIO.id);
    for (const m of MODULES) {
      expect(screen.getByTestId(`client-module-${m.id}`)).toBeInTheDocument();
    }
    expect(screen.getByTestId('client-module-comercial')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('client-module-produtos')).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByTestId('client-module-exception-comercial')).toHaveTextContent('exceção');
    expect(screen.queryByTestId('client-module-exception-comanda')).toBeNull();
  });

  it('desligar módulo pede confirmação com o que fica oculto e grava enabled false', async () => {
    render(<ClientModulesSection client={client()} />);
    await userEvent.click(screen.getByTestId('client-module-contratos'));

    const dialog = await screen.findByTestId('module-change-confirm');
    expect(within(dialog).getByText(/A Studio JS tem 14 contratos/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/Isto afeta/)).toBeNull();
    expect(loadPreview).toHaveBeenCalledWith({
      variables: {
        input: {
          scope: 'ORGANIZATION',
          organizationId: 'org-1',
          enabledModules: ['comanda', 'financeiro', 'comissoes', 'eventos', 'comercial'],
        },
      },
    });
    expect(setModule).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByTestId('module-change-confirm-ok'));
    await waitFor(() => expect(setModule).toHaveBeenCalledTimes(1));
    expect(setModule.mock.calls[0][0].variables.input).toEqual({
      organizationId: 'org-1',
      moduleId: 'contratos',
      enabled: false,
    });
  });

  it('desligar uma exceção ligada volta ao padrão do grupo (enabled null)', async () => {
    render(<ClientModulesSection client={client()} />);
    await userEvent.click(screen.getByTestId('client-module-comercial'));
    const dialog = await screen.findByTestId('module-change-confirm');
    await userEvent.click(within(dialog).getByTestId('module-change-confirm-ok'));
    await waitFor(() => expect(setModule).toHaveBeenCalledTimes(1));
    expect(setModule.mock.calls[0][0].variables.input.enabled).toBeNull();
  });

  it('ligar módulo do grupo desligado por exceção envia null, sem confirmação', async () => {
    const c = client({
      effectiveModules: ['financeiro', 'eventos', 'contratos'],
      moduleExceptions: [{ moduleId: 'comanda', enabled: false }],
    });
    render(<ClientModulesSection client={c} />);
    await userEvent.click(screen.getByTestId('client-module-comanda'));
    await waitFor(() => expect(setModule).toHaveBeenCalledTimes(1));
    expect(setModule.mock.calls[0][0].variables.input).toEqual({
      organizationId: 'org-1',
      moduleId: 'comanda',
      enabled: null,
    });
    expect(loadPreview).not.toHaveBeenCalled();
  });

  it('ligar módulo que o grupo não tem envia enabled true', async () => {
    render(<ClientModulesSection client={client()} />);
    await userEvent.click(screen.getByTestId('client-module-produtos'));
    await waitFor(() => expect(setModule).toHaveBeenCalledTimes(1));
    expect(setModule.mock.calls[0][0].variables.input.enabled).toBe(true);
  });

  it('dependente com o base desligado fica travado com o motivo', () => {
    const c = client({ effectiveModules: ['comanda'], moduleExceptions: [] });
    render(<ClientModulesSection client={c} />);
    expect(screen.getByTestId('client-module-contratos')).toBeDisabled();
    expect(screen.getByText('Ligue Eventos e noivas antes.')).toBeInTheDocument();
  });

  it('trocar o grupo confirma com os módulos do novo grupo mais as exceções e grava', async () => {
    render(<ClientModulesSection client={client()} />);
    await userEvent.selectOptions(screen.getByLabelText('Grupo'), CLINICA.id);
    const dialog = await screen.findByTestId('module-change-confirm');
    expect(loadPreview).toHaveBeenCalledWith({
      variables: {
        input: {
          scope: 'ORGANIZATION',
          organizationId: 'org-1',
          enabledModules: ['comanda', 'financeiro', 'comercial'],
        },
      },
    });
    await userEvent.click(within(dialog).getByTestId('module-change-confirm-ok'));
    await waitFor(() => expect(setGroup).toHaveBeenCalledTimes(1));
    expect(setGroup.mock.calls[0][0].variables.input).toEqual({
      organizationId: 'org-1',
      groupId: CLINICA.id,
    });
  });
});

describe('AdminClientsPage', () => {
  it('mostra a coluna Grupo no lugar de Segmento', () => {
    renderPage();
    expect(screen.getByRole('columnheader', { name: 'Grupo' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /Segmento/ })).toBeNull();
    expect(screen.getByRole('cell', { name: 'Studio de noivas' })).toBeInTheDocument();
  });

  it('Novo cliente exige o grupo e envia groupId', async () => {
    createClient.mockResolvedValue({
      data: {
        adminCreateClient: {
          client: client(),
          temporaryPassword: 'senha-temp',
          errors: [],
        },
      },
    });
    renderPage();
    await userEvent.click(screen.getAllByRole('button', { name: /Novo cliente/ })[0]);
    await userEvent.type(screen.getByLabelText('Nome do salão'), 'Studio Novo');
    await userEvent.type(screen.getByLabelText('Responsável'), 'Maria');
    await userEvent.type(screen.getByLabelText('E-mail de acesso'), 'maria@novo.com');
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(await screen.findByText('Escolha o grupo da empresa.')).toBeInTheDocument();
    expect(createClient).not.toHaveBeenCalled();

    await userEvent.selectOptions(screen.getByTestId('create-client-group'), CLINICA.id);
    await userEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));
    await waitFor(() => expect(createClient).toHaveBeenCalledTimes(1));
    expect(createClient.mock.calls[0][0].variables.input).toEqual({
      salonName: 'Studio Novo',
      ownerName: 'Maria',
      ownerEmail: 'maria@novo.com',
      groupId: CLINICA.id,
    });
  });
});
