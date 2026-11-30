import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { pickSearchable } from '@/test-utils-searchable';
import { ClientsListQuery } from '@/features/clients/api/clients.api';
import { ServicesQuery } from '@/features/catalog/api/servicos.api';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { SuggestProfessionalsQuery } from '../api/professional-suggestion.api';
import {
  CreateVisitMutation,
  ProfessionalsForServiceQuery,
  VisitPackagesQuery,
} from '../api/appointments.api';
import { VisitFormDialog } from '../components/calendar/VisitFormDialog';
import type { ScheduleProfessional } from '../components/calendar/types';
import { discountAccess } from './discount-fixtures';

// Fase 12.1, plano 05: bloco "Desconto" no Cadastrar agendamento (D-01, D-03).

function service(id: string, name: string, basePrice: string) {
  return {
    __typename: 'Service',
    id,
    name,
    categoryId: 'cat',
    category: { __typename: 'ServiceCategory', id: 'cat', name: 'Cabelo', parentId: null },
    basePrice,
    defaultDurationMinutes: 60,
    displayOrder: 1,
    coverImageUrl: null,
    pricingVariants: [],
  };
}

function pkgService(id: string, name: string, order: number) {
  return {
    __typename: 'PackageService',
    serviceId: id,
    quantity: 1,
    displayOrder: order,
    service: { __typename: 'Service', id, name, defaultDurationMinutes: 60 },
  };
}

const pros: ScheduleProfessional[] = ['p1', 'p2'].map((id, i) => ({
  id,
  name: `Profissional ${i + 1}`,
  initials: `P${i + 1}`,
  color: '#7E22CE',
}));

const client = {
  __typename: 'Client',
  id: 'c1',
  fullName: 'Ana Social',
  phone: '11999990000',
  email: null,
  cpf: null,
  birthDate: null,
  address: null,
  rg: null,
  postalCode: null,
  phone2: null,
  phone3: null,
  notes: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

type VisitErrors = { code: string; message: string; field: string | null }[];

const captured: Record<string, unknown>[] = [];

function mocks(errors: VisitErrors = []): MockedResponse[] {
  return [
    {
      request: { query: ClientsListQuery },
      variableMatcher: (v) => !!v.search,
      maxUsageCount: 50,
      result: { data: { clients: { __typename: 'ClientsPage', totalCount: 1, rows: [client] } } },
    },
    {
      request: { query: ClientsListQuery },
      variableMatcher: (v) => !v.search,
      maxUsageCount: 50,
      result: { data: { clients: { __typename: 'ClientsPage', totalCount: 0, rows: [] } } },
    },
    {
      request: { query: ServicesQuery },
      variableMatcher: () => true,
      maxUsageCount: 50,
      result: {
        data: {
          services: [service('s-corte', 'Corte', '100.00'), service('s-esc', 'Escova', '50.00')],
        },
      },
    },
    {
      request: { query: VisitPackagesQuery },
      variableMatcher: () => true,
      maxUsageCount: 50,
      result: {
        data: {
          packages: [
            {
              __typename: 'Package',
              id: 'pkg-ce',
              name: 'Corte & Escova',
              services: [pkgService('s-corte', 'Corte', 0), pkgService('s-esc', 'Escova', 1)],
            },
          ],
        },
      },
    },
    {
      request: { query: ProfessionalsForServiceQuery },
      variableMatcher: () => true,
      maxUsageCount: 50,
      result: {
        data: {
          professionalsForService: ['p1', 'p2'].map((id) => ({
            __typename: 'Professional',
            id,
            displayName: id,
            isFixed: true,
          })),
        },
      },
    },
    {
      request: { query: SuggestProfessionalsQuery },
      variableMatcher: () => true,
      maxUsageCount: 50,
      result: { data: { suggestProfessionals: [] } },
    },
    {
      request: { query: CreateVisitMutation },
      variableMatcher: (v) => {
        captured.push(v);
        return true;
      },
      maxUsageCount: 10,
      result: { data: { createVisit: { appointments: [], comandaId: null, errors } } },
    },
  ];
}

function dialog(open: boolean) {
  return (
    <VisitFormDialog
      open={open}
      onOpenChange={() => undefined}
      date={new Date(2026, 10, 6)}
      professionals={pros}
      initialTime={{ hour: 10, minute: 0, profId: 'p1' }}
      onCreated={() => undefined}
    />
  );
}

function renderDialog(errors: VisitErrors = []) {
  captured.length = 0;
  const m = mocks(errors);
  const view = render(<MockedProvider mocks={m}>{dialog(true)}</MockedProvider>);
  return {
    ...view,
    reopen() {
      view.rerender(<MockedProvider mocks={m}>{dialog(false)}</MockedProvider>);
      view.rerender(<MockedProvider mocks={m}>{dialog(true)}</MockedProvider>);
    },
  };
}

function openDiscount() {
  fireEvent.click(screen.getByTestId('visit-discount-toggle'));
}

async function pickClient(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByTestId('visit-client-search'), 'Ana');
  await user.click(await screen.findByTestId('visit-client-option-c1'));
}

afterEach(() => {
  useAuthStore.setState({ access: null });
});

describe('D-03: bloco só para quem tem "Conceder desconto"', () => {
  it('sem acesso carregado o bloco não aparece', () => {
    useAuthStore.setState({ access: null });
    renderDialog();
    expect(screen.queryByTestId('visit-discount-toggle')).toBeNull();
  });

  it('item desligado esconde o bloco', () => {
    useAuthStore.setState({ access: discountAccess(false) });
    renderDialog();
    expect(screen.queryByTestId('visit-discount-toggle')).toBeNull();
  });

  it('item ligado mostra o bloco recolhido', () => {
    useAuthStore.setState({ access: discountAccess(true) });
    renderDialog();
    const toggle = screen.getByTestId('visit-discount-toggle');
    expect(toggle).toHaveTextContent('Desconto (opcional)');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveClass('min-h-[44px]');
    expect(screen.queryByTestId('visit-discount-value')).toBeNull();
  });
});

describe('D-01: campos do desconto', () => {
  it('abre com tipo %, valor e motivo de até 200 caracteres', () => {
    useAuthStore.setState({ access: discountAccess(true) });
    renderDialog();
    openDiscount();
    expect(screen.getByTestId('visit-discount-toggle')).toHaveAttribute('aria-expanded', 'true');
    const type = screen.getByTestId('visit-discount-type') as HTMLSelectElement;
    expect(type.value).toBe('percent');
    expect(Array.from(type.options).map((o) => [o.value, o.textContent])).toEqual([
      ['percent', '%'],
      ['amount', 'R$'],
    ]);
    expect(screen.getByTestId('visit-discount-value')).toBeInTheDocument();
    expect(screen.getByTestId('visit-discount-reason')).toHaveAttribute('maxLength', '200');
  });

  it('máscara de % e de R$; trocar o tipo limpa o valor', () => {
    useAuthStore.setState({ access: discountAccess(true) });
    renderDialog();
    openDiscount();
    const value = () => screen.getByTestId('visit-discount-value') as HTMLInputElement;
    fireEvent.change(value(), { target: { value: '1000' } });
    expect(value().value).toBe('10,00');
    expect(screen.getByTestId('visit-discount-toggle')).toHaveTextContent(
      'Desconto (opcional): 10,00%',
    );
    fireEvent.change(screen.getByTestId('visit-discount-type'), { target: { value: 'amount' } });
    expect(value().value).toBe('');
    fireEvent.change(value(), { target: { value: '150000' } });
    expect(value().value).toBe('1.500,00');
    expect(screen.getByTestId('visit-discount-toggle')).toHaveTextContent(
      'Desconto (opcional): R$ 1.500,00',
    );
  });

  it('estima o desconto sobre o total de tabela dos serviços', async () => {
    useAuthStore.setState({ access: discountAccess(true) });
    renderDialog();
    await pickSearchable('visit-line-0-service', 's-corte');
    fireEvent.click(screen.getByTestId('visit-add-line'));
    await pickSearchable('visit-line-1-service', 's-esc');
    openDiscount();
    fireEvent.change(screen.getByTestId('visit-discount-value'), { target: { value: '1000' } });
    expect(screen.getByTestId('visit-discount-estimate')).toHaveTextContent(
      'Desconto estimado: R$ 15,00 de R$ 150,00 (valores de tabela)',
    );
  });

  it('com pacote na linha não há estimativa', async () => {
    const user = userEvent.setup();
    useAuthStore.setState({ access: discountAccess(true) });
    renderDialog();
    const kind = screen.getByTestId('visit-line-0-kind-package');
    await waitFor(() => expect(kind).toBeEnabled());
    await user.click(kind);
    await pickSearchable('visit-line-0-package', 'pkg-ce');
    openDiscount();
    fireEvent.change(screen.getByTestId('visit-discount-value'), { target: { value: '1000' } });
    expect(screen.queryByTestId('visit-discount-estimate')).toBeNull();
  });
});

describe('Envio do desconto no createVisit', () => {
  it('manda discount com tipo, valor decimal e motivo', async () => {
    const user = userEvent.setup();
    useAuthStore.setState({ access: discountAccess(true) });
    renderDialog();
    await pickClient(user);
    await pickSearchable('visit-line-0-service', 's-corte');
    openDiscount();
    fireEvent.change(screen.getByTestId('visit-discount-value'), { target: { value: '1000' } });
    fireEvent.change(screen.getByTestId('visit-discount-reason'), {
      target: { value: 'Cliente fiel' },
    });
    await user.click(screen.getByTestId('visit-submit'));
    await waitFor(() => expect(captured).toHaveLength(1));
    expect((captured[0].input as { discount?: unknown }).discount).toEqual({
      type: 'percent',
      value: '10.00',
      reason: 'Cliente fiel',
    });
  });

  it('sem valor não manda discount', async () => {
    const user = userEvent.setup();
    useAuthStore.setState({ access: discountAccess(true) });
    renderDialog();
    await pickClient(user);
    await pickSearchable('visit-line-0-service', 's-corte');
    await user.click(screen.getByTestId('visit-submit'));
    await waitFor(() => expect(captured).toHaveLength(1));
    expect('discount' in (captured[0].input as object)).toBe(false);
  });

  it('valor sem motivo mostra o erro e não envia', async () => {
    const user = userEvent.setup();
    useAuthStore.setState({ access: discountAccess(true) });
    renderDialog();
    await pickClient(user);
    await pickSearchable('visit-line-0-service', 's-corte');
    openDiscount();
    fireEvent.change(screen.getByTestId('visit-discount-value'), { target: { value: '1000' } });
    await user.click(screen.getByTestId('visit-submit'));
    expect(await screen.findByTestId('visit-error')).toHaveTextContent(
      'Informe o motivo do desconto (mínimo 3 caracteres).',
    );
    expect(captured).toHaveLength(0);
  });

  it('mostra a recusa do servidor (DISCOUNT_FORBIDDEN)', async () => {
    const user = userEvent.setup();
    useAuthStore.setState({ access: discountAccess(true) });
    renderDialog([
      {
        code: 'DISCOUNT_FORBIDDEN',
        message: 'Você não tem permissão para conceder desconto.',
        field: 'discount',
      },
    ]);
    await pickClient(user);
    await pickSearchable('visit-line-0-service', 's-corte');
    openDiscount();
    fireEvent.change(screen.getByTestId('visit-discount-value'), { target: { value: '1000' } });
    fireEvent.change(screen.getByTestId('visit-discount-reason'), {
      target: { value: 'Cliente fiel' },
    });
    await user.click(screen.getByTestId('visit-submit'));
    expect(await screen.findByTestId('visit-error')).toHaveTextContent(
      'Você não tem permissão para conceder desconto.',
    );
  });

  it('reabrir o modal recolhe o bloco e limpa os campos', () => {
    useAuthStore.setState({ access: discountAccess(true) });
    const view = renderDialog();
    openDiscount();
    fireEvent.change(screen.getByTestId('visit-discount-type'), { target: { value: 'amount' } });
    fireEvent.change(screen.getByTestId('visit-discount-value'), { target: { value: '2000' } });
    fireEvent.change(screen.getByTestId('visit-discount-reason'), {
      target: { value: 'Aniversário' },
    });
    view.reopen();
    expect(screen.getByTestId('visit-discount-toggle')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('visit-discount-toggle')).toHaveTextContent(/^Desconto \(opcional\)$/);
    openDiscount();
    expect((screen.getByTestId('visit-discount-type') as HTMLSelectElement).value).toBe('percent');
    expect(screen.getByTestId('visit-discount-value')).toHaveValue('');
    expect(screen.getByTestId('visit-discount-reason')).toHaveValue('');
  });
});
