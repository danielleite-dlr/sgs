import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import {
  ContractGroupQuery,
  ContractPackagesQuery,
  ContractServicesQuery,
  ContractSettingsQuery,
  ContractsQuery,
  ContractsSummaryQuery,
  MarkContractsSignedMutation,
} from '../api/contracts.api';
import { ContractsPage } from '../pages/ContractsPage';
import { makeContract, makeSettings, withTypenames } from './contract-fixtures';

const SETTINGS = makeSettings();

const LATE = makeContract({
  id: 'ct-late',
  code: 'CT-2030-001',
  balanceOverdue: true,
  daysToBalanceDue: -3,
});
const PENDING = makeContract({
  id: 'ct-pend',
  code: 'CT-2030-002',
  brideName: 'Bia Lima',
  depositPending: '500.00',
  paid: '0.00',
});

/** Os números do topo vêm de consulta própria, então toda renderização precisa deles. */
const summaryMock = (over: Partial<Record<string, number | string>> = {}): MockedResponse => ({
  request: { query: ContractsSummaryQuery },
  maxUsageCount: 10,
  result: {
    data: {
      contractsSummary: {
        __typename: 'ContractsSummary',
        total: 2,
        active: 1,
        awaitingSignature: 1,
        receivable: '1000.00',
        ...over,
      },
    },
  },
});

function renderPage(mocks: MockedResponse[], url = '/contratos') {
  return render(
    <MockedProvider mocks={[summaryMock(), ...mocks]}>
      <MemoryRouter initialEntries={[url]}>
        <ContractsPage />
      </MemoryRouter>
    </MockedProvider>,
  );
}

const listMock = (vars: Record<string, unknown>, contracts: unknown[]): MockedResponse => ({
  request: { query: ContractsQuery, variables: vars },
  result: { data: { contracts } },
});

const groupMock = (packageId: string | null = null): MockedResponse => ({
  request: { query: ContractGroupQuery, variables: { id: 'g1' } },
  result: {
    data: {
      bridalGroup: {
        __typename: 'BridalGroup',
        id: 'g1',
        name: 'Casamento Ana',
        eventDate: '2030-06-15',
        status: 'active',
        contractId: null,
        packageId,
        members: [
          {
            __typename: 'BridalGroupMember',
            id: 'm1',
            clientName: 'Ana Souza',
            role: 'bride',
            coveredByContract: true,
            services: [
              {
                __typename: 'BridalMemberService',
                id: 'ms1',
                serviceId: 's1',
                serviceName: 'Maquiagem noiva',
                purpose: 'event',
              },
            ],
          },
          {
            __typename: 'BridalGroupMember',
            id: 'm2',
            clientName: 'Carla Mãe',
            role: 'companion',
            coveredByContract: false,
            services: [],
          },
        ],
      },
    },
  },
});

describe('ContractsPage', () => {
  beforeEach(() => {
    useAuthStore.setState({ roleName: 'MANAGER', permissions: [], access: null });
  });

  it('lista mostra badges Vencido e Entrada pendente', async () => {
    renderPage([listMock({}, [withTypenames(LATE), withTypenames(PENDING)])]);
    const table = await screen.findByTestId('contracts-table');
    expect(within(table).getByText('Vencido')).toBeInTheDocument();
    expect(within(table).getByText('Entrada pendente')).toBeInTheDocument();
    expect(screen.getByText('Bia Lima')).toBeInTheDocument();
  });

  it('busca filtra por nome da noiva enquanto digita (sem acento)', async () => {
    const JOSE = makeContract({
      id: 'ct-j',
      code: 'CT-2030-003',
      brideName: 'Joséfa Prado',
      bridePhone: '(11) 91234-0000',
    });
    renderPage([listMock({}, [withTypenames(LATE), withTypenames(PENDING), withTypenames(JOSE)])]);
    await screen.findByText('Bia Lima');
    fireEvent.change(screen.getByTestId('contract-search'), {
      target: { value: 'josefa' },
    });
    expect(screen.getByText('Joséfa Prado')).toBeInTheDocument();
    expect(screen.queryByText('Bia Lima')).not.toBeInTheDocument();
    expect(screen.queryByText('Ana Souza')).not.toBeInTheDocument();
  });

  it('busca por telefone ignora máscara e mostra aviso sem resultado', async () => {
    const JOSE = makeContract({
      id: 'ct-j',
      code: 'CT-2030-003',
      brideName: 'Joséfa Prado',
      bridePhone: '(11) 91234-0000',
      contractorPhone: null,
    });
    renderPage([listMock({}, [withTypenames(LATE), withTypenames(JOSE)])]);
    await screen.findByText('Joséfa Prado');
    fireEvent.change(screen.getByTestId('contract-search'), {
      target: { value: '91234' },
    });
    expect(screen.getByText('Joséfa Prado')).toBeInTheDocument();
    expect(screen.queryByText('Ana Souza')).not.toBeInTheDocument();
    fireEvent.change(screen.getByTestId('contract-search'), {
      target: { value: '99876-5432' },
    });
    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
    expect(screen.queryByText('Joséfa Prado')).not.toBeInTheDocument();
    fireEvent.change(screen.getByTestId('contract-search'), {
      target: { value: 'Zuleica' },
    });
    expect(screen.getByText('Nenhum contrato corresponde a "Zuleica".')).toBeInTheDocument();
  });

  it('filtro Vencidos consulta com derived overdue', async () => {
    renderPage([
      listMock({}, [withTypenames(LATE), withTypenames(PENDING)]),
      listMock({ derived: 'overdue' }, [withTypenames(LATE)]),
    ]);
    await screen.findByText('Bia Lima');
    fireEvent.click(screen.getByTestId('contract-filter-overdue'));
    await waitFor(() => expect(screen.queryByText('Bia Lima')).not.toBeInTheDocument());
    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
  });

  it('?grupo=<id> abre o formulário do contrato', async () => {
    const mocks: MockedResponse[] = [
      listMock({}, []),
      groupMock(),
      {
        request: { query: ContractServicesQuery },
        result: {
          data: {
            services: [
              {
                __typename: 'Service',
                id: 's1',
                name: 'Maquiagem noiva',
                basePrice: '800.00',
              },
            ],
          },
        },
      },
      {
        request: { query: ContractPackagesQuery },
        result: { data: { packages: [] } },
      },
      {
        request: { query: ContractSettingsQuery },
        result: { data: { contractSettings: SETTINGS } },
      },
    ];
    renderPage(mocks, '/contratos?grupo=g1');
    expect(await screen.findByTestId('contract-form')).toBeInTheDocument();
    const items = await screen.findByTestId('contract-items');
    expect(within(items).getByText('Maquiagem noiva')).toBeInTheDocument();
    expect(screen.getByTestId('contract-form-total')).toHaveTextContent('R$ 800,00');
    expect(screen.getByTestId('contract-uncovered')).toHaveTextContent('Carla Mãe');
  });

  it('?grupo=<id> já vem com o pacote do grupo (ou sem pacote se ele foi excluído)', async () => {
    const pkg = {
      __typename: 'Package',
      id: 'p1',
      name: 'Pacote Ouro',
      price: '2500.00',
      depositKind: null,
      depositValue: null,
    };
    const base = (packageId: string | null, packages: unknown[]): MockedResponse[] => [
      listMock({}, []),
      groupMock(packageId),
      {
        request: { query: ContractServicesQuery },
        result: {
          data: {
            services: [
              {
                __typename: 'Service',
                id: 's1',
                name: 'Maquiagem noiva',
                basePrice: '800.00',
              },
            ],
          },
        },
      },
      {
        request: { query: ContractPackagesQuery },
        result: { data: { packages } },
      },
      {
        request: { query: ContractSettingsQuery },
        result: { data: { contractSettings: SETTINGS } },
      },
    ];
    const { unmount } = renderPage(base('p1', [pkg]), '/contratos?grupo=g1');
    await screen.findByTestId('contract-items');
    expect(screen.getByLabelText('Pacote (opcional)')).toHaveValue('p1');
    expect(
      screen.getByText(/Os serviços da noiva entram pelo preço do pacote/),
    ).toBeInTheDocument();
    unmount();
    renderPage(base('p-excluido', [pkg]), '/contratos?grupo=g1');
    await screen.findByTestId('contract-items');
    expect(screen.getByLabelText('Pacote (opcional)')).toHaveValue('');
  });

  it('botão Novo contrato abre o formulário sem consultar o grupo', async () => {
    renderPage([
      listMock({}, []),
      {
        request: { query: ContractServicesQuery },
        result: { data: { services: [] } },
      },
      {
        request: { query: ContractPackagesQuery },
        result: { data: { packages: [] } },
      },
      {
        request: { query: ContractSettingsQuery },
        result: { data: { contractSettings: SETTINGS } },
      },
    ]);
    fireEvent.click(await screen.findByTestId('new-contract'));
    expect(await screen.findByTestId('contract-form')).toBeInTheDocument();
    expect(await screen.findByTestId('new-contract-fields')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Novo contrato' })).toBeInTheDocument();
  });

  it('?novo=1 abre o formulário novo direto', async () => {
    renderPage(
      [
        listMock({}, []),
        {
          request: { query: ContractServicesQuery },
          result: { data: { services: [] } },
        },
        {
          request: { query: ContractPackagesQuery },
          result: { data: { packages: [] } },
        },
        {
          request: { query: ContractSettingsQuery },
          result: { data: { contractSettings: SETTINGS } },
        },
      ],
      '/contratos?novo=1',
    );
    expect(await screen.findByTestId('new-contract-fields')).toBeInTheDocument();
  });

  it('sem contract.write não aparece o botão Novo contrato', async () => {
    useAuthStore.setState({
      roleName: 'PROFESSIONAL',
      permissions: ['contract.read'],
    });
    renderPage([listMock({}, [])]);
    await screen.findByText('Nenhum contrato encontrado.');
    expect(screen.queryByTestId('new-contract')).not.toBeInTheDocument();
  });

  // Quick 261217-cct: com myAccess carregado, quem manda é o item 'criar-contrato'.
  it.each([
    ['desligado', false, false],
    ['ganho', true, true],
  ])(
    'Atendente com criar-contrato %s: botão aparece=%s',
    async (_rotulo, itemOn, esperado) => {
      useAuthStore.setState({
        roleName: 'ATTENDANT',
        permissions: ['contract.read'],
        access: {
          memberId: 'm1',
          roleName: 'ATTENDANT',
          canManageAccess: false,
          // A união traz contract.write do item ganho; a tela não pode olhar só para ela.
          permissions: itemOn ? ['contract.read', 'contract.write'] : ['contract.read'],
          items: [
            {
              id: 'contratos',
              label: 'Contratos',
              group: 'eventos',
              groupLabel: 'Eventos',
              enabled: true,
              defaultEnabled: true,
              source: 'DEFAULT',
              adjustable: true,
              lockReason: null,
              permissions: ['contract.read', 'contract.payment'],
            },
            {
              id: 'criar-contrato',
              label: 'Criar e editar contrato',
              group: 'eventos',
              groupLabel: 'Eventos',
              enabled: itemOn,
              defaultEnabled: false,
              source: itemOn ? 'GRANTED' : 'DEFAULT',
              adjustable: true,
              lockReason: null,
              permissions: itemOn ? ['contract.read', 'contract.write'] : [],
            },
          ],
        },
      });
      renderPage([listMock({}, [])]);
      await screen.findByText('Nenhum contrato encontrado.');
      expect(!!screen.queryByTestId('new-contract')).toBe(esperado);
    },
  );

  it('aba Configurações fica oculta para MANAGER', async () => {
    renderPage([listMock({}, [])]);
    await screen.findByText('Nenhum contrato encontrado.');
    expect(screen.queryByRole('tab', { name: 'Configurações' })).not.toBeInTheDocument();
  });

  it('ADMIN abre Configurações e vê dados do studio, prazos e textos', async () => {
    useAuthStore.setState({ roleName: 'ADMIN', permissions: [] });
    renderPage([
      listMock({}, []),
      {
        request: { query: ContractSettingsQuery },
        result: { data: { contractSettings: SETTINGS } },
      },
    ]);
    const tab = await screen.findByRole('tab', { name: 'Configurações' });
    fireEvent.mouseDown(tab, { button: 0 });
    fireEvent.click(tab);
    expect(await screen.findByText('Dados do studio')).toBeInTheDocument();
    expect(screen.getByLabelText('Prazo para desistência (dias)')).toHaveValue(7);
    expect(screen.getByLabelText('Obs. dos testes')).toBeInTheDocument();
  });

  it('a integração tem aba própria e não entra em Configurações (fase 16)', async () => {
    useAuthStore.setState({ roleName: 'ADMIN', permissions: [] });
    renderPage([
      listMock({}, []),
      {
        request: { query: ContractSettingsQuery },
        maxUsageCount: 10,
        result: { data: { contractSettings: SETTINGS } },
      },
    ]);

    // Configurações é do contrato: nada da ZapSign aqui.
    const settings = await screen.findByRole('tab', { name: 'Configurações' });
    fireEvent.mouseDown(settings, { button: 0 });
    fireEvent.click(settings);
    expect(await screen.findByText('Dados do studio')).toBeInTheDocument();
    expect(screen.queryByTestId('zapsign-settings')).not.toBeInTheDocument();

    // A integração vive na aba Integrações, e só ela.
    const integrations = screen.getByRole('tab', { name: 'Integrações' });
    fireEvent.mouseDown(integrations, { button: 0 });
    fireEvent.click(integrations);
    expect(await screen.findByTestId('zapsign-settings')).toBeInTheDocument();
    expect(screen.queryByText('Dados do studio')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Prazo para desistência (dias)')).not.toBeInTheDocument();
  });

  /**
   * Quem começou a usar o sistema depois de já vender no papel tem dezenas de contrato
   * preso em rascunho, e portanto fora da Previsão de caixa. Marcar um por um, abrindo
   * cada tela, é o que trava a regularização — daí a seleção na própria lista.
   */
  describe('marcar em lote como assinados', () => {
    const RASCUNHO = makeContract({ id: 'ct-d1', code: 'CT-2030-010', status: 'draft' });
    const AGUARDANDO = makeContract({
      id: 'ct-d2',
      code: 'CT-2030-011',
      status: 'awaiting_acceptance',
      brideName: 'Duda Reis',
    });

    it('a caixinha só aparece em contrato sem assinatura', async () => {
      renderPage([
        listMock({}, [withTypenames(RASCUNHO), withTypenames(AGUARDANDO), withTypenames(LATE)]),
      ]);
      await screen.findByTestId('contracts-table');
      expect(screen.getByTestId('contract-select-ct-d1')).toBeInTheDocument();
      expect(screen.getByTestId('contract-select-ct-d2')).toBeInTheDocument();
      // LATE é `active`: já tem aceite, marcar sobrescreveria prova de verdade
      expect(screen.queryByTestId('contract-select-ct-late')).not.toBeInTheDocument();
    });

    it('selecionar todos pega só os sem assinatura e conta na barra', async () => {
      renderPage([
        listMock({}, [withTypenames(RASCUNHO), withTypenames(AGUARDANDO), withTypenames(LATE)]),
      ]);
      await screen.findByTestId('contracts-table');
      expect(screen.queryByTestId('contract-bulk-bar')).not.toBeInTheDocument();
      fireEvent.click(screen.getByTestId('contract-select-all'));
      expect(screen.getByTestId('contract-bulk-bar')).toHaveTextContent(
        '2 contratos selecionados',
      );
      fireEvent.click(screen.getByTestId('contract-bulk-clear'));
      expect(screen.queryByTestId('contract-bulk-bar')).not.toBeInTheDocument();
    });

    it('manda os selecionados com a data digitada e recarrega a lista', async () => {
      const mark: MockedResponse = {
        request: {
          query: MarkContractsSignedMutation,
          variables: {
            ids: ['ct-d1', 'ct-d2'],
            signedAt: new Date('2026-11-12T12:00:00').toISOString(),
            note: 'Assinados em papel antes do sistema.',
          },
        },
        result: {
          data: {
            markContractsSigned: {
              __typename: 'MarkContractsSignedPayload',
              contracts: [
                withTypenames({ ...RASCUNHO, status: 'active' }),
                withTypenames({ ...AGUARDANDO, status: 'active' }),
              ],
              failures: [],
              errors: [],
            },
          },
        },
      };
      renderPage([
        { ...listMock({}, [withTypenames(RASCUNHO), withTypenames(AGUARDANDO)]), maxUsageCount: 5 },
        mark,
      ]);
      await screen.findByTestId('contracts-table');
      fireEvent.click(screen.getByTestId('contract-select-all'));
      fireEvent.click(screen.getByTestId('contract-bulk-mark-signed'));
      expect(await screen.findByTestId('mark-signed-bulk-dialog')).toHaveTextContent(
        'Marcar 2 contratos como assinados',
      );
      fireEvent.change(screen.getByTestId('mark-signed-bulk-date'), {
        target: { value: '12/11/2026' },
      });
      fireEvent.change(screen.getByTestId('mark-signed-bulk-note'), {
        target: { value: 'Assinados em papel antes do sistema.' },
      });
      fireEvent.click(screen.getByTestId('mark-signed-bulk-submit'));
      // A mutation só casa se os ids e a data forem os digitados; se não casar, sobra erro.
      await waitFor(() =>
        expect(screen.queryByTestId('mark-signed-bulk-error')).not.toBeInTheDocument(),
      );
      await waitFor(() =>
        expect(screen.queryByTestId('mark-signed-bulk-dialog')).not.toBeInTheDocument(),
      );
      expect(screen.queryByTestId('contract-bulk-bar')).not.toBeInTheDocument();
    });

    it('quem ficou de fora aparece pelo código, com o diálogo aberto', async () => {
      const mark: MockedResponse = {
        request: {
          query: MarkContractsSignedMutation,
          variables: {
            ids: ['ct-d1', 'ct-d2'],
            signedAt: new Date('2026-11-12T12:00:00').toISOString(),
            note: null,
          },
        },
        result: {
          data: {
            markContractsSigned: {
              __typename: 'MarkContractsSignedPayload',
              contracts: [withTypenames({ ...RASCUNHO, status: 'active' })],
              failures: [
                {
                  __typename: 'ContractSignFailure',
                  id: 'ct-d2',
                  code: 'CONTRACT_CANCELLED',
                  message: 'Este contrato está cancelado.',
                },
              ],
              errors: [],
            },
          },
        },
      };
      renderPage([
        { ...listMock({}, [withTypenames(RASCUNHO), withTypenames(AGUARDANDO)]), maxUsageCount: 5 },
        mark,
      ]);
      await screen.findByTestId('contracts-table');
      fireEvent.click(screen.getByTestId('contract-select-all'));
      fireEvent.click(screen.getByTestId('contract-bulk-mark-signed'));
      await screen.findByTestId('mark-signed-bulk-dialog');
      fireEvent.change(screen.getByTestId('mark-signed-bulk-date'), {
        target: { value: '12/11/2026' },
      });
      fireEvent.click(screen.getByTestId('mark-signed-bulk-submit'));
      const aviso = await screen.findByTestId('mark-signed-bulk-failures');
      expect(aviso).toHaveTextContent('CT-2030-011');
      expect(aviso).toHaveTextContent('Este contrato está cancelado.');
      // o diálogo não fecha sozinho: senão a pessoa acha que marcou os dois
      expect(screen.getByTestId('mark-signed-bulk-dialog')).toBeInTheDocument();
    });

    it('sem contract.write não há caixinha nenhuma', async () => {
      useAuthStore.setState({ roleName: 'PROFESSIONAL', permissions: ['contract.read'] });
      renderPage([listMock({}, [withTypenames(RASCUNHO)])]);
      await screen.findByTestId('contracts-table');
      expect(screen.queryByTestId('contract-select-all')).not.toBeInTheDocument();
      expect(screen.queryByTestId('contract-select-ct-d1')).not.toBeInTheDocument();
    });
  });

  describe('layout da lista', () => {
    it('os cartões do topo trazem os números do resumo', async () => {
      renderPage([listMock({}, [withTypenames(LATE), withTypenames(PENDING)])]);
      await screen.findByTestId('contracts-table');
      expect(screen.getByTestId('contracts-kpi-total')).toHaveTextContent('2');
      expect(screen.getByTestId('contracts-kpi-active')).toHaveTextContent('1');
      expect(screen.getByTestId('contracts-kpi-awaiting')).toHaveTextContent('1');
      expect(screen.getByTestId('contracts-kpi-receivable')).toHaveTextContent('R$ 1.000,00');
    });

    /**
     * Os cartões são o retrato do todo: se encolhessem junto com o filtro, "Total de
     * contratos" passaria a significar "total do filtro", que é outra coisa.
     */
    it('os cartões não mudam quando o filtro muda', async () => {
      renderPage([
        listMock({}, [withTypenames(LATE), withTypenames(PENDING)]),
        listMock({ derived: 'overdue' }, [withTypenames(LATE)]),
      ]);
      await screen.findByText('Bia Lima');
      fireEvent.click(screen.getByTestId('contract-filter-overdue'));
      await waitFor(() => expect(screen.queryByText('Bia Lima')).not.toBeInTheDocument());
      expect(screen.getByTestId('contracts-kpi-total')).toHaveTextContent('2');
    });

    it('o código fica embaixo do nome da noiva, não em coluna própria', async () => {
      renderPage([listMock({}, [withTypenames(PENDING)])]);
      const table = await screen.findByTestId('contracts-table');
      const linha = within(table).getByTestId('contract-row-ct-pend');
      expect(linha).toHaveTextContent('Bia Lima');
      expect(linha).toHaveTextContent('CT-2030-002');
      // o cabeçalho perdeu a coluna Código
      expect(within(table).queryByRole('columnheader', { name: 'Código' })).toBeNull();
    });

    it('pagina de 10 em 10 e diz o intervalo', async () => {
      const muitos = Array.from({ length: 12 }, (_, i) =>
        withTypenames(
          makeContract({
            id: `ct-${i}`,
            code: `CT-2030-1${String(i).padStart(2, '0')}`,
            brideName: `Noiva ${i}`,
          }),
        ),
      );
      renderPage([listMock({}, muitos)]);
      await screen.findByTestId('contracts-table');
      expect(screen.getByTestId('contracts-range')).toHaveTextContent(
        'Mostrando 1–10 de 12 contratos',
      );
      expect(screen.getByText('Noiva 0')).toBeInTheDocument();
      expect(screen.queryByText('Noiva 11')).not.toBeInTheDocument();

      fireEvent.click(screen.getByTestId('contracts-next'));
      expect(screen.getByTestId('contracts-range')).toHaveTextContent(
        'Mostrando 11–12 de 12 contratos',
      );
      expect(screen.getByText('Noiva 11')).toBeInTheDocument();
      expect(screen.queryByText('Noiva 0')).not.toBeInTheDocument();
      expect(screen.getByTestId('contracts-page')).toHaveTextContent('Página 2 de 2');
    });

    it('uma página só não mostra os botões de navegar', async () => {
      renderPage([listMock({}, [withTypenames(PENDING)])]);
      await screen.findByTestId('contracts-table');
      expect(screen.getByTestId('contracts-range')).toHaveTextContent(
        'Mostrando 1–1 de 1 contrato',
      );
      expect(screen.queryByTestId('contracts-next')).not.toBeInTheDocument();
    });

    /**
     * Com 44 rascunhos em 5 páginas, marcar de 10 em 10 seria o trabalho que a seleção em
     * lote veio tirar — por isso a barra oferece esticar para a lista inteira.
     */
    it('a caixinha do cabeçalho marca a página; a barra estica para a lista toda', async () => {
      const rascunhos = Array.from({ length: 12 }, (_, i) =>
        withTypenames(
          makeContract({
            id: `ct-d${i}`,
            code: `CT-2030-2${String(i).padStart(2, '0')}`,
            brideName: `Rascunho ${i}`,
            status: 'draft',
          }),
        ),
      );
      renderPage([listMock({}, rascunhos)]);
      await screen.findByTestId('contracts-table');
      fireEvent.click(screen.getByTestId('contract-select-all'));
      expect(screen.getByTestId('contract-bulk-bar')).toHaveTextContent(
        '10 contratos selecionados',
      );

      fireEvent.click(screen.getByTestId('contract-bulk-select-all'));
      expect(screen.getByTestId('contract-bulk-bar')).toHaveTextContent(
        '12 contratos selecionados',
      );
      // marcados todos, o convite some
      expect(screen.queryByTestId('contract-bulk-select-all')).not.toBeInTheDocument();
    });
  });

  it('lista mostra o nome da noiva em caixa normal (UX-16)', async () => {
    renderPage([listMock({}, [withTypenames({ ...PENDING, brideName: 'BIA LIMA' })])]);
    const table = await screen.findByTestId('contracts-table');
    expect(within(table).getByText('Bia Lima')).toBeInTheDocument();
    expect(within(table).queryByText('BIA LIMA')).toBeNull();
  });
});
