import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ServicesQuery } from '@/features/catalog/api/servicos.api';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { BridalGroupsQuery, CreateBridalGroupMutation } from '../api/bridal.api';
import { ContractPackagesQuery } from '../api/contracts.api';
import { BridalGroupsPage } from '../pages/BridalGroupsPage';
import { group, member } from './bridal-fixtures';

const g1 = group({
  id: 'g1',
  name: 'Casamento Ana',
  contractId: 'k1',
  contractCode: 'CT-001',
  contractStatus: 'active',
  members: [
    member({
      id: 'm1',
      role: 'bride',
      clientName: 'Ana Lima',
      clientPhone: '(21) 98888-1234',
    }),
    member({ id: 'm2' }),
  ],
});
const g2 = group({
  id: 'g2',
  name: 'Casamento Bia',
  eventDate: '2026-12-12',
  members: [
    member({
      id: 'm3',
      role: 'bride',
      clientName: 'Béatriz Souza',
      clientPhone: null,
    }),
  ],
});

const listMock: MockedResponse = {
  request: { query: BridalGroupsQuery },
  variableMatcher: () => true,
  maxUsageCount: 20,
  result: { data: { bridalGroups: [g1, g2] } },
};
const servicesMock: MockedResponse = {
  request: { query: ServicesQuery },
  variableMatcher: () => true,
  maxUsageCount: 50,
  result: { data: { services: [] } },
};

const packagesMock: MockedResponse = {
  request: { query: ContractPackagesQuery },
  maxUsageCount: 20,
  result: {
    data: {
      packages: [
        {
          __typename: 'Package',
          id: 'p1',
          name: 'Pacote Ouro',
          price: '2500.00',
          depositKind: null,
          depositValue: null,
        },
        {
          __typename: 'Package',
          id: 'p2',
          name: 'Pacote Prata',
          price: '1800.00',
          depositKind: null,
          depositValue: null,
        },
      ],
    },
  },
};

function renderPage(extra: MockedResponse[] = []) {
  return render(
    <MockedProvider mocks={[listMock, servicesMock, packagesMock, ...extra]}>
      <MemoryRouter initialEntries={['/noivas']}>
        <Routes>
          <Route path="/noivas" element={<BridalGroupsPage />} />
          <Route path="/noivas/:id" element={<div data-testid="detail-route" />} />
        </Routes>
      </MemoryRouter>
    </MockedProvider>,
  );
}

afterEach(() => {
  useAuthStore.setState({ roleName: null });
});

describe('BridalGroupsPage', () => {
  it('lista os grupos com o badge do contrato', async () => {
    useAuthStore.setState({ roleName: 'ATTENDANT' });
    renderPage();
    expect(await screen.findByText('Casamento Ana')).toBeInTheDocument();
    expect(screen.getByText('Casamento Bia')).toBeInTheDocument();
    expect(screen.getByText('CT-001 — Ativo')).toBeInTheDocument();
    expect(screen.getByText('Sem contrato')).toBeInTheDocument();
    expect(screen.getByText('05/12/2026')).toBeInTheDocument();
  });

  it('busca filtra por nome da noiva (sem acento) e por telefone com máscara', async () => {
    renderPage();
    await screen.findByText('Casamento Bia');
    const input = screen.getByTestId('group-search');
    fireEvent.change(input, { target: { value: 'beatriz' } });
    expect(screen.getByText('Casamento Bia')).toBeInTheDocument();
    expect(screen.queryByText('Casamento Ana')).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: '98888-1234' } });
    expect(screen.getByText('Casamento Ana')).toBeInTheDocument();
    expect(screen.queryByText('Casamento Bia')).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'Zuleica' } });
    expect(screen.getByTestId('groups-empty')).toHaveTextContent(
      'Nenhum grupo corresponde a "Zuleica".',
    );
  });

  it('ATTENDANT vê "Novo grupo"; PROFESSIONAL não', async () => {
    useAuthStore.setState({ roleName: 'ATTENDANT' });
    const { unmount } = renderPage();
    await screen.findByText('Casamento Ana');
    expect(screen.getByText('Novo grupo')).toBeInTheDocument();
    unmount();
    useAuthStore.setState({ roleName: 'PROFESSIONAL' });
    renderPage();
    await screen.findByText('Casamento Ana');
    expect(screen.queryByText('Novo grupo')).not.toBeInTheDocument();
  });

  it('cria grupo com noiva e 4 acompanhantes novas fora do contrato', async () => {
    useAuthStore.setState({ roleName: 'MANAGER' });
    let sent: {
      input: {
        companions: { coveredByContract: boolean }[];
        bride: { coveredByContract: boolean };
      };
    } | null = null;
    renderPage([
      {
        request: { query: CreateBridalGroupMutation },
        variableMatcher: (v) => {
          sent = v as typeof sent;
          return true;
        },
        result: {
          data: {
            createBridalGroup: {
              __typename: 'BridalGroupPayload',
              group: g1,
              errors: [],
            },
          },
        },
      },
    ]);
    await screen.findByText('Casamento Ana');
    fireEvent.click(screen.getByTestId('new-group'));
    fireEvent.change(await screen.findByTestId('bg-name'), {
      target: { value: 'Casamento Carol' },
    });
    fireEvent.change(screen.getByTestId('bg-date'), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByTestId('bride-name'), {
      target: { value: 'Carol Souza' },
    });
    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(screen.getByTestId('bg-add-companion'));
      fireEvent.change(await screen.findByTestId(`companion-${i}-name`), {
        target: { value: `Madrinha ${i + 1}` },
      });
    }
    fireEvent.click(screen.getByTestId('bg-submit'));
    expect(await screen.findByTestId('detail-route')).toBeInTheDocument();
    expect(sent).not.toBeNull();
    const input = sent!.input;
    expect(input.companions).toHaveLength(4);
    expect(input.companions.every((c) => c.coveredByContract === false)).toBe(true);
    expect(input.bride.coveredByContract).toBe(true);
  });

  it('valida o nome da noiva antes de enviar', async () => {
    useAuthStore.setState({ roleName: 'MANAGER' });
    renderPage();
    await screen.findByText('Casamento Ana');
    fireEvent.click(screen.getByTestId('new-group'));
    fireEvent.change(await screen.findByTestId('bg-name'), {
      target: { value: 'Grupo' },
    });
    fireEvent.change(screen.getByTestId('bg-date'), {
      target: { value: '2026-12-20' },
    });
    fireEvent.click(screen.getByTestId('bg-submit'));
    await waitFor(() =>
      expect(screen.getByTestId('bg-errors')).toHaveTextContent('Noiva: informe o nome.'),
    );
  });

  it('escolhe o "Pacote contratado" e envia group.packageId', async () => {
    useAuthStore.setState({ roleName: 'MANAGER' });
    let sent: { input: { group: Record<string, unknown> } } | null = null;
    renderPage([
      {
        request: { query: CreateBridalGroupMutation },
        variableMatcher: (v) => {
          sent = v as typeof sent;
          return true;
        },
        result: {
          data: {
            createBridalGroup: {
              __typename: 'BridalGroupPayload',
              group: g1,
              errors: [],
            },
          },
        },
      },
    ]);
    await screen.findByText('Casamento Ana');
    fireEvent.click(screen.getByTestId('new-group'));
    const select = await screen.findByLabelText('Pacote contratado');
    await screen.findByRole('option', { name: 'Pacote Ouro — R$ 2.500,00' });
    expect(Array.from((select as HTMLSelectElement).options).map((o) => o.textContent)).toEqual([
      'Sem pacote',
      'Pacote Ouro — R$ 2.500,00',
      'Pacote Prata — R$ 1.800,00',
    ]);
    fireEvent.change(select, { target: { value: 'p1' } });
    fireEvent.change(screen.getByTestId('bg-name'), {
      target: { value: 'Casamento Carol' },
    });
    fireEvent.change(screen.getByTestId('bg-date'), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByTestId('bride-name'), {
      target: { value: 'Carol Souza' },
    });
    fireEvent.click(screen.getByTestId('bg-submit'));
    expect(await screen.findByTestId('detail-route')).toBeInTheDocument();
    expect(sent!.input.group).toEqual({
      name: 'Casamento Carol',
      eventDate: '2026-12-20',
      readyBy: null,
      companionsReadyBy: null,
      locationKind: 'studio',
      locationAddress: null,
      locationName: null,
      eventKind: 'noiva',
      eventTime: null,
      travelMinutesBefore: 0,
      travelMinutesAfter: 0,
      notes: null,
      packageId: 'p1',
      contractNotRequired: false,
      contractNotRequiredReason: null,
    });
  });

  // Quick 261217-gsc: dispensa de contrato por grupo (contrato em papel, evento avulso).
  it('marca "contrato fora do sistema" e envia a dispensa com o motivo', async () => {
    useAuthStore.setState({ roleName: 'MANAGER' });
    let sent: { input: { group: Record<string, unknown> } } | null = null;
    renderPage([
      {
        request: { query: CreateBridalGroupMutation },
        variableMatcher: (v) => {
          sent = v as typeof sent;
          return true;
        },
        result: {
          data: {
            createBridalGroup: {
              __typename: 'BridalGroupPayload',
              group: g1,
              errors: [],
            },
          },
        },
      },
    ]);
    await screen.findByText('Casamento Ana');
    fireEvent.click(screen.getByTestId('new-group'));
    // O motivo só aparece depois de marcar a dispensa.
    expect(screen.queryByTestId('bg-no-contract-reason')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('bg-no-contract'));
    fireEvent.change(await screen.findByTestId('bg-no-contract-reason'), {
      target: { value: 'Contrato em papel de 03/2025' },
    });
    fireEvent.change(screen.getByTestId('bg-name'), {
      target: { value: 'Casamento Carol' },
    });
    fireEvent.change(screen.getByTestId('bg-date'), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByTestId('bride-name'), {
      target: { value: 'Carol Souza' },
    });
    fireEvent.click(screen.getByTestId('bg-submit'));
    expect(await screen.findByTestId('detail-route')).toBeInTheDocument();
    expect(sent!.input.group).toMatchObject({
      contractNotRequired: true,
      contractNotRequiredReason: 'Contrato em papel de 03/2025',
    });
  });
});
