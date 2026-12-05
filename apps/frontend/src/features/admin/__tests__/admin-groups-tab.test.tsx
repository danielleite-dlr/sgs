import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import type { AdminGroup, AdminModulePreview } from '../api/admin-groups.api';
import { MODULES } from './admin-fixtures';

const createGroup = vi.fn();
const updateGroup = vi.fn();
const deleteGroup = vi.fn();
const loadPreview = vi.fn();
let previewData: { adminModuleChangePreview: AdminModulePreview } | undefined;
let groups: AdminGroup[] = [];

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('../api/admin-groups.api', () => ({
  useAdminGroupsQuery: () => ({ data: { adminGroups: groups }, loading: false }),
  useAdminModulesQuery: () => ({ data: { adminModules: MODULES } }),
  useAdminCreateGroupMutation: () => [createGroup, { loading: false }],
  useAdminUpdateGroupMutation: () => [updateGroup, { loading: false }],
  useAdminDeleteGroupMutation: () => [deleteGroup, { loading: false }],
  useAdminModuleChangePreviewLazyQuery: () => [
    loadPreview,
    { data: previewData, loading: false, error: undefined },
  ],
}));

vi.mock('../pages/AdminClientsPage', () => ({
  AdminClientsPage: () => <div>lista de clientes</div>,
}));

vi.mock('../components/PlatformAccessDialog', () => ({
  PlatformAccessDialog: () => null,
}));

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useAuth: () => ({ logout: vi.fn(), enterClient: vi.fn() }),
}));

const { AdminGroupsTab } = await import('../components/AdminGroupsTab');
const { AdminPage } = await import('../pages/AdminPage');

const STUDIO: AdminGroup = {
  id: 'g-studio',
  name: 'Studio de noivas',
  enabledModules: ['comanda', 'financeiro', 'comissoes', 'produtos', 'pacotes'],
  orgCount: 2,
};
const VAZIO: AdminGroup = { id: 'g-vazio', name: 'Vazio', enabledModules: [], orgCount: 0 };

function setMaster(isPlatformMaster: boolean) {
  useAuthStore.setState({ isPlatformMaster });
}

beforeEach(() => {
  groups = [STUDIO, VAZIO];
  previewData = undefined;
  createGroup.mockReset();
  updateGroup.mockReset();
  deleteGroup.mockReset();
  loadPreview.mockReset();
  setMaster(true);
});
afterEach(() => cleanup());

describe('AdminPage', () => {
  it('mostra as abas Clientes e Grupos', async () => {
    render(<AdminPage />);
    expect(screen.getByTestId('admin-tab-clientes')).toHaveTextContent('Clientes');
    expect(screen.getByText('lista de clientes')).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('admin-tab-grupos'));
    expect(await screen.findByRole('heading', { name: /Grupos/ })).toBeInTheDocument();
  });
});

describe('AdminGroupsTab', () => {
  it('lista grupo, módulos e empresas; master vê Novo grupo e Editar', () => {
    render(<AdminGroupsTab />);
    const row = screen.getByText('Studio de noivas').closest('tr')!;
    expect(within(row).getByText('5 de 8')).toBeInTheDocument();
    expect(within(row).getByText('2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Novo grupo/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar Studio de noivas' })).toBeInTheDocument();
    // só grupo sem empresas pode ser excluído
    expect(screen.queryByRole('button', { name: 'Excluir Studio de noivas' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Excluir Vazio' })).toBeInTheDocument();
  });

  it('admin não-master só vê a lista', () => {
    setMaster(false);
    render(<AdminGroupsTab />);
    expect(screen.getByText('Studio de noivas')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Novo grupo/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull();
  });

  it('formulário: dependente travado com o motivo e cascata com aviso', async () => {
    render(<AdminGroupsTab />);
    await userEvent.click(screen.getByRole('button', { name: 'Editar Studio de noivas' }));
    const contratos = screen.getByTestId('group-module-contratos');
    expect(contratos).toBeDisabled();
    expect(screen.getByText('Ligue Eventos e noivas antes.')).toBeInTheDocument();

    await userEvent.click(screen.getByTestId('group-module-comanda'));
    expect(screen.getByTestId('group-module-comissoes')).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Comissões também foi desligado porque depende de Comanda e caixa.',
    );
  });

  it('mudar módulos de grupo com empresas pede confirmação antes de gravar', async () => {
    previewData = {
      adminModuleChangePreview: {
        affectedOrgCount: 2,
        turningOff: ['pacotes'],
        turningOn: [],
        cascaded: [],
        hidden: [
          {
            organizationId: 'o1',
            tradeName: 'Studio JS',
            message:
              'A Studio JS tem 3 pacotes. Ficam ocultos, nada é apagado. Ao religar, volta tudo.',
          },
        ],
        hiddenMoreCount: 1,
        dependencyError: null,
      },
    };
    updateGroup.mockResolvedValue({
      data: { adminUpdateGroup: { group: STUDIO, cascaded: [], errors: [] } },
    });
    render(<AdminGroupsTab />);
    await userEvent.click(screen.getByRole('button', { name: 'Editar Studio de noivas' }));
    await userEvent.click(screen.getByTestId('group-module-pacotes'));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    const dialog = await screen.findByTestId('module-change-confirm');
    expect(within(dialog).getByText('Isto afeta 2 empresas.')).toBeInTheDocument();
    expect(within(dialog).getByText(/A Studio JS tem 3 pacotes/)).toBeInTheDocument();
    expect(within(dialog).getByText('e outras 1 empresas')).toBeInTheDocument();
    expect(loadPreview).toHaveBeenCalledWith({
      variables: {
        input: {
          scope: 'GROUP',
          groupId: 'g-studio',
          enabledModules: ['comanda', 'financeiro', 'comissoes', 'produtos'],
        },
      },
    });
    expect(updateGroup).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByTestId('module-change-confirm-ok'));
    await waitFor(() => expect(updateGroup).toHaveBeenCalledTimes(1));
    expect(updateGroup.mock.calls[0][0].variables.input).toEqual({
      groupId: 'g-studio',
      name: null,
      enabledModules: ['comanda', 'financeiro', 'comissoes', 'produtos'],
    });
  });

  it('cancelar a confirmação não grava', async () => {
    previewData = {
      adminModuleChangePreview: {
        affectedOrgCount: 2,
        turningOff: ['pacotes'],
        turningOn: [],
        cascaded: [],
        hidden: [],
        hiddenMoreCount: 0,
        dependencyError: null,
      },
    };
    render(<AdminGroupsTab />);
    await userEvent.click(screen.getByRole('button', { name: 'Editar Studio de noivas' }));
    await userEvent.click(screen.getByTestId('group-module-pacotes'));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    const dialog = await screen.findByTestId('module-change-confirm');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(updateGroup).not.toHaveBeenCalled();
  });

  it('grupo novo grava direto; nome repetido mostra o erro do servidor no campo', async () => {
    createGroup.mockResolvedValue({
      data: {
        adminCreateGroup: {
          group: null,
          cascaded: [],
          errors: [
            {
              code: 'GROUP_NAME_TAKEN',
              message: 'Já existe um grupo com esse nome.',
              field: 'name',
            },
          ],
        },
      },
    });
    render(<AdminGroupsTab />);
    await userEvent.click(screen.getByRole('button', { name: /Novo grupo/ }));
    await userEvent.type(screen.getByLabelText('Nome do grupo'), 'Vazio');
    await userEvent.click(screen.getByTestId('group-module-comercial'));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(createGroup).toHaveBeenCalledTimes(1));
    expect(createGroup.mock.calls[0][0].variables.input).toEqual({
      name: 'Vazio',
      enabledModules: ['comercial'],
    });
    expect(loadPreview).not.toHaveBeenCalled();
    expect(await screen.findByText('Já existe um grupo com esse nome.')).toBeInTheDocument();
  });
});
