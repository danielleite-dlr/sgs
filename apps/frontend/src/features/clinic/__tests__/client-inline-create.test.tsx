import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedProvider } from '@apollo/client/testing';
import type { MockedResponse } from '@apollo/client/testing';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { ClientsListQuery, CreateClientMutation } from '@/features/clients/api/clients.api';
import { ClientSearchSelect } from '../components/ClientSearchSelect';

const EMPTY_CLIENT = {
  phone: null,
  email: null,
  cpf: null,
  birthDate: null,
  address: null,
  rg: null,
  postalCode: null,
  phone2: null,
  phone3: null,
  notes: null,
  createdAt: '2026-12-09T00:00:00.000Z',
  updatedAt: '2026-12-09T00:00:00.000Z',
};

function listMock(rows: { id: string; fullName: string }[]): MockedResponse {
  return {
    request: {
      query: ClientsListQuery,
      variables: { search: null, limit: 200, offset: 0 },
    },
    result: {
      data: {
        clients: {
          rows: rows.map((r) => ({ ...r, ...EMPTY_CLIENT })),
          totalCount: rows.length,
        },
      },
    },
    maxUsageCount: 3,
  };
}

const createMock: MockedResponse = {
  request: {
    query: CreateClientMutation,
    variables: {
      input: { fullName: 'MARIA NOVA', phone: '(11) 98888-7777', email: null },
    },
  },
  result: {
    data: {
      createClient: {
        client: { id: 'c-nova', fullName: 'MARIA NOVA', ...EMPTY_CLIENT },
        errors: [],
      },
    },
  },
};

function setPermissions(permissions: string[]) {
  useAuthStore.setState({
    access: {
      memberId: 'm1',
      roleName: 'ADMIN',
      permissions,
      canManageAccess: false,
      enabledModules: ['prontuario', 'anamnese'],
      items: [],
    },
  });
}

afterEach(() => {
  useAuthStore.setState({ access: null });
});

/**
 * Fase 14: quem está no prontuário ou na ficha precisa cadastrar a cliente que
 * acabou de chegar sem sair da tela.
 */
describe('14 — cadastrar cliente pelo formulário da clínica', () => {
  it('abre o cadastro pelo seletor e seleciona a cliente criada', async () => {
    setPermissions(['client.read', 'client.write']);
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(
      <MockedProvider mocks={[listMock([{ id: 'c1', fullName: 'ANA' }]), createMock]}>
        <ClientSearchSelect value="" onChange={onChange} />
      </MockedProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('client')).not.toHaveAttribute('disabled'));
    await user.click(screen.getByTestId('client'));
    await user.type(screen.getByTestId('client-search'), 'MARIA NOVA');

    // A busca não acha ninguém, mas a ação de cadastrar segue visível.
    expect(screen.getByText('Nenhuma cliente encontrada.')).toBeTruthy();
    await user.click(screen.getByTestId('client-new'));

    // O nome digitado na busca já vem preenchido.
    const nameField = screen.getByTestId('new-client-name') as HTMLInputElement;
    expect(nameField.value).toBe('MARIA NOVA');

    await user.type(screen.getByTestId('new-client-phone'), '11988887777');
    await user.click(screen.getByTestId('new-client-save'));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith('c-nova'));
  });

  it('cobra nome e um contato antes de chamar o servidor', async () => {
    setPermissions(['client.read', 'client.write']);
    const user = userEvent.setup();

    render(
      <MockedProvider mocks={[listMock([])]}>
        <ClientSearchSelect value="" onChange={vi.fn()} />
      </MockedProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('client')).not.toHaveAttribute('disabled'));
    await user.click(screen.getByTestId('client'));
    await user.click(screen.getByTestId('client-new'));
    await user.click(screen.getByTestId('new-client-save'));

    expect(screen.getByText('Digite o nome completo da cliente.')).toBeTruthy();

    await user.type(screen.getByTestId('new-client-name'), 'MARIA NOVA');
    await user.click(screen.getByTestId('new-client-save'));
    expect(screen.getByText('Informe pelo menos um telefone ou e-mail.')).toBeTruthy();
  });

  it('sem permissão de escrever cliente, só dá para escolher quem já existe', async () => {
    setPermissions(['client.read']);
    const user = userEvent.setup();

    render(
      <MockedProvider mocks={[listMock([{ id: 'c1', fullName: 'ANA' }])]}>
        <ClientSearchSelect value="" onChange={vi.fn()} />
      </MockedProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('client')).not.toHaveAttribute('disabled'));
    await user.click(screen.getByTestId('client'));
    expect(screen.getByTestId('client-option-c1')).toBeTruthy();
    expect(screen.queryByTestId('client-new')).toBeNull();
  });
});
