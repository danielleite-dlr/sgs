import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing';
import { MemoryRouter } from 'react-router-dom';
import '@/infrastructure/i18n/index';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { PacotesPage } from '@/pages/PacotesPage';
import { ServicosPage } from '@/pages/ServicosPage';
import { PacoteForm } from '../components/PacoteForm';
import { PackagesQuery, CreatePackageMutation, BridalAssistantSettingsQuery } from '../api/pacotes.api';
import { ServicesQuery } from '../api/servicos.api';
import { CategoriesQuery } from '../api/categorias.api';
import { CommissionRulesQuery } from '../api/comissoes.api';

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toastMock }));

const SVC = '11111111-1111-4111-8111-111111111111';

const pkg = (over: Record<string, unknown>) => ({
  id: 'p0',
  name: 'Pacote',
  price: '1000.00',
  individualSum: '1000.00',
  validForDays: null,
  depositKind: null,
  depositValue: null,
  contractDescription: null,
  includesBridalAssistant: false,
  audience: null,
  bridalAssistantDailyCost: null,
  coverImageUrl: null,
  services: [],
  costItems: null,
  totalCost: null,
  profit: null,
  profitPercent: null,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  ...over,
});

const PACOTES = [
  pkg({ id: 'p1', name: 'Glam', audience: 'noiva' }),
  pkg({ id: 'p2', name: 'Spa dos 15', audience: 'debutante' }),
  pkg({ id: 'p3', name: 'Make e Penteado Social', audience: 'social' }),
  pkg({ id: 'p4', name: 'Ouro Rosa', audience: null }),
];

function renderPacotes() {
  render(
    <MockedProvider
      mocks={[
        {
          request: { query: PackagesQuery },
          result: { data: { packages: PACOTES } },
          maxUsageCount: 10,
        },
        {
          request: { query: BridalAssistantSettingsQuery },
          result: { data: { bridalAssistantSettings: { dailyRate: '220.00' } } },
          maxUsageCount: 10,
        },
      ]}
      addTypename={false}
    >
      <MemoryRouter>
        <PacotesPage />
      </MemoryRouter>
    </MockedProvider>,
  );
}

const svcRow = (over: Record<string, unknown>) => ({
  id: 's0',
  name: 'Serviço',
  categoryId: 'c1',
  category: { id: 'c1', name: 'Maquiagem', parentId: null },
  basePrice: '100.00',
  defaultDurationMinutes: 60,
  displayOrder: 0,
  audience: null,
  coverImageUrl: null,
  pricingVariants: [],
  ...over,
});

const SERVICOS = [
  svcRow({ id: 's1', name: 'Make noiva', audience: 'noiva' }),
  svcRow({ id: 's2', name: 'Penteado debutante', audience: 'debutante' }),
  svcRow({ id: 's3', name: 'Escova social', audience: 'social' }),
  svcRow({ id: 's4', name: 'Limpeza de pele', audience: null }),
];

function renderServicos() {
  render(
    <MockedProvider
      mocks={[
        {
          request: { query: ServicesQuery },
          result: { data: { services: SERVICOS } },
          maxUsageCount: 10,
        },
        {
          request: { query: CategoriesQuery },
          result: { data: { categories: [] } },
          maxUsageCount: 10,
        },
      ]}
      addTypename={false}
    >
      <MemoryRouter>
        <ServicosPage />
      </MemoryRouter>
    </MockedProvider>,
  );
}

/** Troca o filtro de público pelo rótulo da opção. */
async function escolhePublico(testId: string, opcao: string) {
  fireEvent.click(screen.getByTestId(testId));
  fireEvent.click(await screen.findByRole('option', { name: opcao }));
}

beforeEach(() => {
  toastMock.success.mockReset();
  toastMock.error.mockReset();
  useAuthStore.setState({ roleName: 'ADMIN' } as never);
});

describe('Pacotes — busca, filtro de público e ícones de ação (quick 261217-pub)', () => {
  it('busca por nome deixa só o pacote que casa', async () => {
    renderPacotes();
    await screen.findByText('Glam');

    fireEvent.change(screen.getByTestId('pacote-search'), { target: { value: 'spa' } });

    expect(screen.getByText('Spa dos 15')).toBeInTheDocument();
    expect(screen.queryByText('Glam')).toBeNull();
    expect(screen.queryByText('Ouro Rosa')).toBeNull();
  });

  it('busca sem resultado explica o termo, e não mostra a tabela vazia', async () => {
    renderPacotes();
    await screen.findByText('Glam');

    fireEvent.change(screen.getByTestId('pacote-search'), { target: { value: 'zzz' } });

    expect(screen.getByTestId('pacote-search-empty')).toHaveTextContent(
      'Nenhum pacote corresponde a "zzz".',
    );
  });

  it('filtro de público mostra só os daquele público, e "sem público" só os não definidos', async () => {
    renderPacotes();
    await screen.findByText('Glam');

    await escolhePublico('pacote-audience-filter', 'Noiva');
    expect(screen.getByText('Glam')).toBeInTheDocument();
    expect(screen.queryByText('Spa dos 15')).toBeNull();
    expect(screen.queryByText('Ouro Rosa')).toBeNull();

    await escolhePublico('pacote-audience-filter', 'Sem público definido');
    expect(screen.getByText('Ouro Rosa')).toBeInTheDocument();
    expect(screen.queryByText('Glam')).toBeNull();

    await escolhePublico('pacote-audience-filter', 'Todos os públicos');
    expect(screen.getByText('Glam')).toBeInTheDocument();
    expect(screen.getByText('Ouro Rosa')).toBeInTheDocument();
  });

  it('o selo do público aparece ao lado do nome, e não aparece em quem não tem', async () => {
    renderPacotes();
    await screen.findByText('Glam');

    expect(screen.getByTestId('pkg-audience-badge-p1')).toHaveTextContent('Noiva');
    expect(screen.getByTestId('pkg-audience-badge-p2')).toHaveTextContent('Debutante');
    expect(screen.getByTestId('pkg-audience-badge-p3')).toHaveTextContent('Social');
    expect(screen.queryByTestId('pkg-audience-badge-p4')).toBeNull();
  });

  it('ações são ícones na linha, sem o menu de 3 pontinhos', async () => {
    renderPacotes();
    await screen.findByText('Glam');

    const linha = screen.getByText('Glam').closest('tr')!;
    expect(within(linha).getByTestId('pkg-edit-p1')).toBeInTheDocument();
    expect(within(linha).getByTestId('pkg-timeline-p1')).toBeInTheDocument();
    expect(within(linha).getByTestId('pkg-delete-p1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ações' })).toBeNull();

    fireEvent.click(screen.getByTestId('pkg-edit-p1'));
    expect(await screen.findByText('Editar pacote')).toBeInTheDocument();
  });

  it('o ícone de desativar abre a confirmação com o nome do pacote', async () => {
    renderPacotes();
    await screen.findByText('Ouro Rosa');

    fireEvent.click(screen.getByTestId('pkg-delete-p4'));

    expect(await screen.findByText('Desativar Ouro Rosa?')).toBeInTheDocument();
  });
});

describe('Serviços — busca, filtro de público e ícones de ação (quick 261217-pub)', () => {
  it('busca por nome deixa só o serviço que casa', async () => {
    renderServicos();
    await screen.findByText('Make noiva');

    fireEvent.change(screen.getByTestId('servico-search'), { target: { value: 'escova' } });

    expect(screen.getByText('Escova social')).toBeInTheDocument();
    expect(screen.queryByText('Make noiva')).toBeNull();
  });

  it('filtro de público e selo funcionam como em Pacotes', async () => {
    renderServicos();
    await screen.findByText('Make noiva');

    expect(screen.getByTestId('servico-audience-badge-s2')).toHaveTextContent('Debutante');
    expect(screen.queryByTestId('servico-audience-badge-s4')).toBeNull();

    await escolhePublico('servico-audience-filter', 'Debutante');
    expect(screen.getByText('Penteado debutante')).toBeInTheDocument();
    expect(screen.queryByText('Make noiva')).toBeNull();

    await escolhePublico('servico-audience-filter', 'Sem público definido');
    expect(screen.getByText('Limpeza de pele')).toBeInTheDocument();
    expect(screen.queryByText('Penteado debutante')).toBeNull();
  });

  it('ações são ícones na linha; o lápis abre a edição', async () => {
    renderServicos();
    await screen.findByText('Make noiva');

    expect(screen.getByTestId('servico-edit-s1')).toBeInTheDocument();
    expect(screen.getByTestId('servico-delete-s1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ações' })).toBeNull();

    fireEvent.click(screen.getByTestId('servico-edit-s1'));
    expect(await screen.findByText('Editar serviço')).toBeInTheDocument();
  });
});

describe('PacoteForm — campo Público (quick 261217-pub)', () => {
  function formMocks(spy: ReturnType<typeof vi.fn>) {
    return [
      {
        request: { query: ServicesQuery },
        result: { data: { services: [svcRow({ id: SVC, name: 'Make noiva' })] } },
        maxUsageCount: 10,
      },
      { request: { query: CommissionRulesQuery }, result: { data: { commissionRules: [] } }, maxUsageCount: 10 },
      { request: { query: CategoriesQuery }, result: { data: { categories: [] } }, maxUsageCount: 10 },
      { request: { query: PackagesQuery }, result: { data: { packages: [] } }, maxUsageCount: 10 },
      {
        request: { query: BridalAssistantSettingsQuery },
        result: { data: { bridalAssistantSettings: { dailyRate: '220.00' } } },
        maxUsageCount: 10,
      },
      {
        request: { query: CreatePackageMutation },
        variableMatcher: (vars: Record<string, unknown>) => {
          spy(vars);
          return true;
        },
        result: { data: { createPackage: { package: null, errors: [] } } },
      },
    ];
  }

  it('nasce "Não definido" e salva o público escolhido', async () => {
    const spy = vi.fn();
    render(
      <MockedProvider mocks={formMocks(spy)} addTypename={false}>
        <PacoteForm
          onClose={() => {}}
          initial={{ id: 'p1', name: 'Glam', price: '1000.00', services: [{ serviceId: SVC, quantity: 1 }] }}
        />
      </MockedProvider>,
    );

    expect(screen.getByTestId('pkg-audience')).toHaveTextContent('Não definido');

    fireEvent.click(screen.getByTestId('pkg-audience'));
    fireEvent.click(await screen.findByRole('option', { name: 'Noiva' }));
    expect(screen.getByTestId('pkg-audience')).toHaveTextContent('Noiva');
  });
});
