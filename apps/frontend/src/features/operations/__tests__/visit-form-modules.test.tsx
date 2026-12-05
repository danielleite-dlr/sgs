import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
import { MODULE_IDS } from '@/features/access/modules';
import { discountAccess } from './discount-fixtures';

// Fase 13, plano 09: Cadastrar agendamento só mostra o que os módulos da empresa permitem.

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
const packageCalls = { count: 0 };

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
      variableMatcher: () => {
        packageCalls.count += 1;
        return true;
      },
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
  packageCalls.count = 0;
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

/** Acesso com "Conceder desconto" ligado e só os módulos fora de `off` ligados. */
function setModules(off: readonly string[]) {
  useAuthStore.setState({
    access: {
      ...discountAccess(true),
      enabledModules: MODULE_IDS.filter((m) => !off.includes(m)),
    },
  });
}

async function pickClient(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByTestId('visit-client-search'), 'Ana');
  await user.click(await screen.findByTestId('visit-client-option-c1'));
}

afterEach(() => {
  useAuthStore.setState({ access: null });
});

describe('Comanda e caixa desligado', () => {
  it('sem Sinal, Desconto e Pacote, e sem consultar pacotes', async () => {
    setModules(['comanda', 'comissoes']);
    renderDialog();
    await screen.findByTestId('visit-submit');
    expect(screen.queryByTestId('visit-deposit-toggle')).toBeNull();
    expect(screen.queryByTestId('visit-discount-toggle')).toBeNull();
    expect(screen.queryByTestId('visit-line-0-kind-package')).toBeNull();
    expect(packageCalls.count).toBe(0);
  });

  it('salvar envia sem sinal, desconto e pacote', async () => {
    const user = userEvent.setup();
    setModules(['comanda', 'comissoes']);
    renderDialog();
    await pickClient(user);
    await pickSearchable('visit-line-0-service', 's-corte');
    await user.click(screen.getByTestId('visit-submit'));
    await waitFor(() => expect(captured).toHaveLength(1));
    const input = captured[0].input as Record<string, unknown>;
    expect(input.deposit ?? null).toBeNull();
    expect(input.discount ?? null).toBeNull();
    expect(input.packageId ?? null).toBeNull();
  });
});

describe('Pacotes desligado (Comanda ligada)', () => {
  it('sem Pacote; Sinal e Desconto continuam', async () => {
    setModules(['pacotes']);
    renderDialog();
    await screen.findByTestId('visit-submit');
    expect(screen.queryByTestId('visit-line-0-kind-package')).toBeNull();
    expect(screen.getByTestId('visit-deposit-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('visit-discount-toggle')).toBeInTheDocument();
    expect(packageCalls.count).toBe(0);
  });
});

describe('Todos os módulos ligados', () => {
  it('Sinal, Desconto e Pacote aparecem como antes', async () => {
    setModules([]);
    renderDialog();
    const kind = await screen.findByTestId('visit-line-0-kind-package');
    await waitFor(() => expect(kind).toBeEnabled());
    expect(screen.getByTestId('visit-deposit-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('visit-discount-toggle')).toBeInTheDocument();
    expect(packageCalls.count).toBeGreaterThan(0);
  });
});

describe('Acesso antigo sem enabledModules', () => {
  it('trata como tudo ligado', async () => {
    useAuthStore.setState({ access: discountAccess(true) });
    renderDialog();
    await screen.findByTestId('visit-submit');
    expect(screen.getByTestId('visit-deposit-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('visit-line-0-kind-package')).toBeInTheDocument();
  });
});
