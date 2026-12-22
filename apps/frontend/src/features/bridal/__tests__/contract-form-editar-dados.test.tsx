import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { ClientByIdQuery } from '@/features/clients/api/clients.api';
import {
  ContractGroupQuery,
  ContractPackagesQuery,
  ContractServicesQuery,
  ContractSettingsQuery,
  UpdateContractMutation,
  type ContractData,
} from '../api/contracts.api';
import { ContractFormDialog } from '../components/ContractFormDialog';
import { makeContract, makeSettings, withTypenames } from './contract-fixtures';

type Vars = Record<string, unknown>;

const GROUP: MockedResponse = {
  request: { query: ContractGroupQuery, variables: { id: 'g1' } },
  result: {
    data: {
      bridalGroup: {
        __typename: 'BridalGroup',
        id: 'g1',
        name: 'Casamento Ana',
        eventDate: '2030-06-15',
        eventTime: '17:00',
        status: 'active',
        contractId: 'ct1',
        packageId: null,
        members: [
          {
            __typename: 'BridalGroupMember',
            id: 'm1',
            clientName: 'Ana Souza',
            role: 'bride',
            coveredByContract: true,
            services: [],
          },
        ],
      },
    },
  },
};

/** Ficha da contratante com RG, CEP e e-mail em branco — o caso do contrato real. */
const CLIENT: MockedResponse = {
  request: { query: ClientByIdQuery, variables: { id: 'c1' } },
  maxUsageCount: 10,
  result: {
    data: {
      client: {
        __typename: 'Client',
        id: 'c1',
        fullName: 'Ana Souza',
        phone: '(21) 99876-5432',
        email: null,
        cpf: '52998224725',
        birthDate: null,
        address: null,
        rg: null,
        postalCode: null,
        phone2: null,
        phone3: null,
        notes: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    },
  },
};

const BASE: MockedResponse[] = [
  GROUP,
  CLIENT,
  {
    request: { query: ContractServicesQuery },
    result: {
      data: {
        services: [
          { __typename: 'Service', id: 's1', name: 'Maquiagem noiva', basePrice: '800.00' },
        ],
      },
    },
  },
  {
    request: { query: ContractPackagesQuery },
    result: {
      data: {
        packages: [
          {
            __typename: 'Package',
            id: 'p1',
            name: 'Essencial',
            price: '1500.00',
            depositKind: null,
            depositValue: null,
          },
        ],
      },
    },
  },
  {
    request: { query: ContractSettingsQuery },
    result: { data: { contractSettings: makeSettings() } },
  },
];

function renderEdit(captured: { vars: Vars | null }, over: Partial<ContractData> = {}) {
  const contract = makeContract({ paymentMode: 'sinal', installments: [], ...over });
  const update: MockedResponse = {
    request: { query: UpdateContractMutation },
    variableMatcher: (vars: Vars) => {
      captured.vars = vars;
      return true;
    },
    result: {
      data: {
        updateContract: {
          __typename: 'ContractPayload',
          contract: withTypenames(contract),
          errors: [],
        },
      },
    },
  };
  render(
    <MockedProvider mocks={[...BASE, update]}>
      <MemoryRouter>
        <ContractFormDialog open onOpenChange={() => undefined} contract={contract} />
      </MemoryRouter>
    </MockedProvider>,
  );
  return contract;
}

describe('ContractFormDialog — editar dados do contrato gerado (261222-edc)', () => {
  beforeEach(() => {
    useAuthStore.setState({ roleName: 'MANAGER', permissions: [] });
  });

  it('abre com a ficha da contratante carregada, inclusive os campos em branco', async () => {
    renderEdit({ vars: null });
    await screen.findByTestId('contractor-fields');
    await waitFor(() =>
      expect(screen.getByLabelText('CPF')).toHaveValue('529.982.247-25'),
    );
    expect(screen.getByLabelText('Nome completo')).toHaveValue('Ana Souza');
    expect(screen.getByLabelText('RG')).toHaveValue('');
    expect(screen.getByLabelText('CEP')).toHaveValue('');
    expect(screen.getByLabelText('E-mail')).toHaveValue('');
  });

  it('manda só os campos da contratante que mudaram, com o CPF sem máscara', async () => {
    const captured = { vars: null as Vars | null };
    renderEdit(captured);
    await screen.findByTestId('contractor-fields');
    await waitFor(() => expect(screen.getByLabelText('CPF')).toHaveValue('529.982.247-25'));

    fireEvent.change(screen.getByLabelText('RG'), { target: { value: '123456789' } });
    fireEvent.change(screen.getByLabelText('CEP'), { target: { value: '06010010' } });
    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: 'ana@exemplo.com' },
    });
    fireEvent.click(screen.getByTestId('contract-submit'));

    await waitFor(() => expect(captured.vars).not.toBeNull());
    const input = (captured.vars as Vars).input as Vars;
    expect(input.contractor).toEqual({
      rg: '12.345.678-9',
      postalCode: '06010-010',
      email: 'ana@exemplo.com',
    });
    // nada mudou no evento: não remarca junto
    expect(input.eventDate).toBeUndefined();
    expect(input.eventTime).toBeUndefined();
  });

  it('sem mexer em nada, o salvar não manda ficha nem remarcação', async () => {
    const captured = { vars: null as Vars | null };
    renderEdit(captured);
    await screen.findByTestId('contractor-fields');
    await waitFor(() => expect(screen.getByLabelText('CPF')).toHaveValue('529.982.247-25'));

    fireEvent.click(screen.getByTestId('contract-submit'));
    await waitFor(() => expect(captured.vars).not.toBeNull());
    const input = (captured.vars as Vars).input as Vars;
    expect(input.contractor).toBeUndefined();
    expect(input.eventDate).toBeUndefined();
  });

  it('remarcar avisa que a agenda fica no dia antigo e manda data e horário', async () => {
    const captured = { vars: null as Vars | null };
    renderEdit(captured);
    await screen.findByTestId('contractor-fields');
    expect(screen.getByLabelText('Data do evento')).toHaveValue('2030-06-15');
    expect(screen.getByLabelText('Horário do evento')).toHaveValue('17:00');
    expect(screen.queryByTestId('reschedule-note')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Data do evento'), {
      target: { value: '2030-08-20' },
    });
    fireEvent.change(screen.getByLabelText('Horário do evento'), {
      target: { value: '18:30' },
    });
    expect(screen.getByTestId('reschedule-note')).toHaveTextContent('15/06/2030');

    fireEvent.click(screen.getByTestId('contract-submit'));
    await waitFor(() => expect(captured.vars).not.toBeNull());
    const input = (captured.vars as Vars).input as Vars;
    expect(input.eventDate).toBe('2030-08-20');
    expect(input.eventTime).toBe('18:30');
  });

  it('o pacote pode ser trocado no contrato já gerado', async () => {
    const captured = { vars: null as Vars | null };
    renderEdit(captured);
    await screen.findByTestId('contractor-fields');
    const select = screen.getByLabelText('Pacote (opcional)');
    expect(select).not.toBeDisabled();

    fireEvent.change(select, { target: { value: 'p1' } });
    // trocar o pacote zera o sinal (o novo pacote não sugere nenhum): sem ele o
    // formulário não deixa salvar, então o valor é informado de novo
    fireEvent.change(screen.getByLabelText('Valor do sinal (R$)'), {
      target: { value: '30000' },
    });
    fireEvent.click(screen.getByTestId('contract-submit'));
    await waitFor(() => expect(captured.vars).not.toBeNull());
    expect(((captured.vars as Vars).input as Vars).packageId).toBe('p1');
  });
});

describe('ContractFormDialog — erro no próprio campo da contratante (261222-cpf)', () => {
  beforeEach(() => {
    useAuthStore.setState({ roleName: 'MANAGER', permissions: [] });
  });

  it('CPF completo e inválido marca o campo e bloqueia o salvar', async () => {
    const captured = { vars: null as Vars | null };
    renderEdit(captured);
    await screen.findByTestId('contractor-fields');
    const cpf = screen.getByLabelText('CPF');
    await waitFor(() => expect(cpf).toHaveValue('529.982.247-25'));

    fireEvent.change(cpf, { target: { value: '47344457818' } });

    expect(await screen.findByTestId('contractor-cpf-error')).toHaveTextContent(
      'CPF inválido. Verifique os números.',
    );
    expect(cpf).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('contract-submit')).toBeDisabled();

    fireEvent.click(screen.getByTestId('contract-submit'));
    expect(captured.vars).toBeNull();
  });

  it('CPF pela metade ainda não fica vermelho', async () => {
    renderEdit({ vars: null });
    await screen.findByTestId('contractor-fields');
    const cpf = screen.getByLabelText('CPF');
    await waitFor(() => expect(cpf).toHaveValue('529.982.247-25'));

    fireEvent.change(cpf, { target: { value: '473444' } });

    expect(screen.queryByTestId('contractor-cpf-error')).not.toBeInTheDocument();
    expect(cpf).not.toHaveAttribute('aria-invalid');
  });

  it('sair do campo acusa o que ficou incompleto', async () => {
    renderEdit({ vars: null });
    await screen.findByTestId('contractor-fields');
    await waitFor(() =>
      expect(screen.getByLabelText('CPF')).toHaveValue('529.982.247-25'),
    );
    const cep = screen.getByLabelText('CEP');

    fireEvent.change(cep, { target: { value: '0601' } });
    expect(screen.queryByTestId('contractor-postalCode-error')).not.toBeInTheDocument();

    fireEvent.blur(cep);
    expect(await screen.findByTestId('contractor-postalCode-error')).toHaveTextContent(
      'CEP inválido.',
    );
  });

  it('corrigido o número, o erro some e o salvar manda o CPF sem máscara', async () => {
    const captured = { vars: null as Vars | null };
    renderEdit(captured);
    await screen.findByTestId('contractor-fields');
    const cpf = screen.getByLabelText('CPF');
    await waitFor(() => expect(cpf).toHaveValue('529.982.247-25'));

    fireEvent.change(cpf, { target: { value: '47344457818' } });
    await screen.findByTestId('contractor-cpf-error');

    fireEvent.change(cpf, { target: { value: '47344457881' } });
    await waitFor(() =>
      expect(screen.queryByTestId('contractor-cpf-error')).not.toBeInTheDocument(),
    );
    expect(cpf).not.toHaveAttribute('aria-invalid');

    fireEvent.click(screen.getByTestId('contract-submit'));
    await waitFor(() => expect(captured.vars).not.toBeNull());
    expect(((captured.vars as Vars).input as Vars).contractor).toEqual({
      cpf: '47344457881',
    });
  });
});
