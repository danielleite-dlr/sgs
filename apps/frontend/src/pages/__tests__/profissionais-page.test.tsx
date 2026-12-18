import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing';
import '@/infrastructure/i18n';
import { ProfissionaisPage } from '../ProfissionaisPage';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { AllMembersQuery } from '@/features/catalog/api/members.api';
import { CategoriesQuery } from '@/features/catalog/api/categorias.api';
import type { AdminMemberData } from '@/features/catalog/api/members.api';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    message: vi.fn(),
  },
}));

const members: AdminMemberData[] = [
  {
    id: 'mem-1',
    displayName: 'Ana Silva',
    email: 'ana@studio.com',
    roleName: 'PROFESSIONAL',
    seniorityTier: 'senior',
    isProfessional: true,
    isBridalAssistant: false,
    isFixed: false,
    servesBridal: false,
    status: 'active',
    phone: '+5511987654321',
    pixKey: '12345678909',
    birthDate: null,
    categories: [
      { id: 'cat-1', name: 'Cabelo' },
      { id: 'cat-2', name: 'Maquiagem' },
    ],
  },
  {
    id: 'mem-2',
    displayName: 'Bruno Souza',
    email: 'bruno@studio.com',
    roleName: 'ATTENDANT',
    seniorityTier: null,
    isProfessional: false,
    isBridalAssistant: false,
    isFixed: false,
    servesBridal: false,
    status: 'inactive',
    phone: null,
    pixKey: null,
    birthDate: null,
    categories: [],
  },
];

function membersMock(data: AdminMemberData[] = members) {
  return {
    request: { query: AllMembersQuery },
    result: { data: { allMembers: data } },
  };
}

const categoriesMock = {
  request: { query: CategoriesQuery },
  result: { data: { categories: [] } },
};

function renderPage(mocks = [membersMock(), categoriesMock]) {
  return render(
    <MockedProvider mocks={mocks} addTypename={false}>
      <ProfissionaisPage />
    </MockedProvider>,
  );
}

/**
 * jsdom has no PointerEvent constructor, so `fireEvent.pointerDown` falls
 * back to a plain `Event` whose `button`/`ctrlKey` properties are dropped —
 * Radix's DropdownMenuTrigger checks `event.button === 0` before opening, so
 * a plain click/pointerDown never opens the menu here. Build the event by
 * hand and set the properties it needs before dispatching it.
 */
function openDropdown(trigger: HTMLElement) {
  const event = new Event('pointerdown', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'button', { value: 0 });
  Object.defineProperty(event, 'ctrlKey', { value: false });
  fireEvent(trigger, event);
}

describe('ProfissionaisPage', () => {
  beforeEach(() => {
    useAuthStore.setState({ roleName: 'ADMIN' });
  });

  afterEach(() => {
    useAuthStore.setState({ roleName: null });
  });

  describe('acoes por papel', () => {
    it('ADMIN ve Cadastrar profissional e a coluna de acoes dos membros', async () => {
      renderPage();
      await screen.findByText('Ana Silva');

      expect(
        screen.getByRole('button', { name: 'Cadastrar profissional' }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: 'Ações' })).toHaveLength(2);
      expect(screen.queryByRole('button', { name: 'Convidar profissional' })).toBeNull();
    });

    it('MANAGER ve Cadastrar profissional e o menu completo de acoes dos membros', async () => {
      useAuthStore.setState({ roleName: 'MANAGER' });
      renderPage();
      await screen.findByText('Ana Silva');

      expect(
        screen.getByRole('button', { name: 'Cadastrar profissional' }),
      ).toBeInTheDocument();
      const buttons = screen.getAllByRole('button', { name: 'Ações' });
      expect(buttons).toHaveLength(2);
      const activeRow = screen.getByText('Ana Silva').closest('tr')!;
      openDropdown(within(activeRow).getByRole('button', { name: 'Ações' }));
      expect(await screen.findByText('Editar')).toBeInTheDocument();
      expect(screen.getByText('Gerar nova senha provisória')).toBeInTheDocument();
      expect(screen.getByText('Desativar')).toBeInTheDocument();
      expect(screen.getByTestId('member-delete-permanent')).toBeInTheDocument();
    });

    it.each(['ATTENDANT', 'PROFESSIONAL'])(
      '%s nao ve nenhuma acao, mas a lista continua legivel',
      async (role) => {
        useAuthStore.setState({ roleName: role });
        renderPage();
        await screen.findByText('Ana Silva');

        expect(
          screen.queryByRole('button', { name: 'Cadastrar profissional' }),
        ).toBeNull();
        expect(screen.queryByRole('button', { name: 'Ações' })).toBeNull();
        expect(screen.queryByRole('columnheader', { name: 'Ações' })).toBeNull();
      },
    );

    it('ATTENDANT no empty state ve a mensagem sem CTA de cadastro', async () => {
      useAuthStore.setState({ roleName: 'ATTENDANT' });
      renderPage([membersMock([]), categoriesMock]);

      expect(
        await screen.findByText('Nenhum profissional cadastrado'),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Cadastrar profissional' }),
      ).toBeNull();
    });
  });

  it('busca filtra por nome sem acento, telefone sem máscara e e-mail', async () => {
    renderPage();
    await screen.findByText('Ana Silva');
    const input = screen.getByTestId('member-search');
    fireEvent.change(input, { target: { value: 'bruno' } });
    expect(screen.getByText('Bruno Souza')).toBeInTheDocument();
    expect(screen.queryByText('Ana Silva')).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: '98765-4321' } });
    expect(screen.getByText('Ana Silva')).toBeInTheDocument();
    expect(screen.queryByText('Bruno Souza')).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'ána' } });
    expect(screen.getByText('Ana Silva')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'Zuleica' } });
    expect(screen.getByTestId('member-search-empty')).toHaveTextContent(
      'Nenhum profissional corresponde a "Zuleica".',
    );
  });

  it('renders name, email, phone, role, category chips and status; no seniority column', async () => {
    renderPage();

    const anaRow = (await screen.findByText('Ana Silva')).closest('tr')!;
    expect(within(anaRow).getByText('ana@studio.com')).toBeInTheDocument();
    expect(within(anaRow).getByText('(11) 98765-4321')).toBeInTheDocument();
    // Role cell text AND the "Profissional" badge both render this label.
    expect(within(anaRow).getAllByText('Profissional').length).toBeGreaterThanOrEqual(2);
    expect(within(anaRow).getByText('Cabelo')).toBeInTheDocument();
    expect(within(anaRow).getByText('Maquiagem')).toBeInTheDocument();
    expect(within(anaRow).queryByText('Sênior')).toBeNull();
    expect(within(anaRow).getByText('Ativo')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Senioridade' })).toBeNull();
    expect(screen.getByRole('columnheader', { name: 'Telefone' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Categorias' })).toBeInTheDocument();

    const brunoRow = screen.getByText('Bruno Souza').closest('tr')!;
    expect(within(brunoRow).getByText('bruno@studio.com')).toBeInTheDocument();
    expect(within(brunoRow).getByText('Atendente')).toBeInTheDocument();
    expect(within(brunoRow).getByText('Inativo')).toBeInTheDocument();
  });

  it('telefone fica numa linha só e o e-mail passou para baixo do nome (quick 261217-pub)', async () => {
    renderPage();
    const anaRow = (await screen.findByText('Ana Silva')).closest('tr')!;

    // a célula do telefone não quebra: "(11) 98765-4321" inteiro numa linha
    const phoneCell = within(anaRow).getByText('(11) 98765-4321').closest('td')!;
    expect(phoneCell.className).toContain('whitespace-nowrap');

    // o e-mail saiu da coluna própria e virou a segunda linha do nome
    expect(screen.queryByRole('columnheader', { name: 'E-mail' })).toBeNull();
    const nameCell = within(anaRow).getByText('Ana Silva').closest('td')!;
    expect(within(nameCell).getByTestId('member-email-mem-1')).toHaveTextContent('ana@studio.com');
  });

  it('mostra no máximo 3 categorias e resume o resto em "+N" (quick 261217-pub)', async () => {
    const muitas: AdminMemberData[] = [
      {
        ...members[0],
        categories: [
          { id: 'c1', name: 'Escovas' },
          { id: 'c2', name: 'Estética' },
          { id: 'c3', name: 'Maquiagem' },
          { id: 'c4', name: 'Massagem' },
          { id: 'c5', name: 'Penteados' },
        ],
      },
      members[1],
    ];
    renderPage([membersMock(muitas), categoriesMock]);
    const row = (await screen.findByText('Ana Silva')).closest('tr')!;

    expect(within(row).getByText('Escovas')).toBeInTheDocument();
    expect(within(row).getByText('Maquiagem')).toBeInTheDocument();
    expect(within(row).queryByText('Massagem')).toBeNull();
    expect(within(row).getByTestId('member-categories-more-mem-1')).toHaveTextContent('+2');
    expect(within(row).getByTestId('member-categories-more-mem-1')).toHaveAttribute(
      'title',
      'Massagem, Penteados',
    );
  });

  it('mostra os selos Fixa e Atende noiva/debutante só para quem tem as marcações', async () => {
    const marcadas: AdminMemberData[] = [
      { ...members[0], isFixed: true, servesBridal: true },
      members[1],
    ];
    renderPage([membersMock(marcadas), categoriesMock]);
    await screen.findByText('Ana Silva');

    expect(screen.getByTestId('member-fixed-badge-mem-1')).toHaveTextContent('Fixa');
    expect(screen.getByTestId('member-serves-bridal-badge-mem-1')).toHaveTextContent(
      'Atende noiva/debutante',
    );
    expect(screen.queryByTestId('member-fixed-badge-mem-2')).toBeNull();
    expect(screen.queryByTestId('member-serves-bridal-badge-mem-2')).toBeNull();
  });

  it('shows "—" for a member without phone or categories, not undefined or empty', async () => {
    renderPage();
    await screen.findByText('Bruno Souza');
    const row = screen.getByText('Bruno Souza').closest('tr')!;
    expect(row).toHaveTextContent('—');
    expect(row).not.toHaveTextContent('undefined');
  });

  it('does not render pending invitations nor an invite button', async () => {
    renderPage();
    await screen.findByText('Ana Silva');
    expect(screen.queryByText('Convites pendentes')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Revogar' })).toBeNull();
  });

  it('offers Reativar for inactive members and Desativar for active members, plus reset for ADMIN', async () => {
    renderPage();
    await screen.findByText('Ana Silva');

    const activeRow = screen.getByText('Ana Silva').closest('tr')!;
    openDropdown(within(activeRow).getByRole('button', { name: 'Ações' }));
    expect(await screen.findByText('Desativar')).toBeInTheDocument();
    expect(screen.getByText('Gerar nova senha provisória')).toBeInTheDocument();
    expect(screen.queryByText('Reativar')).toBeNull();

    // Close menu by pressing Escape, then open the inactive member's menu
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

    const inactiveRow = screen.getByText('Bruno Souza').closest('tr')!;
    openDropdown(within(inactiveRow).getByRole('button', { name: 'Ações' }));
    expect(await screen.findByText('Reativar')).toBeInTheDocument();
    expect(screen.queryByText('Desativar')).toBeNull();
  });

  it('mostra a Assistente com o papel "Assistente", sem categorias e sem redefinir senha', async () => {
    const assistant: AdminMemberData = {
      ...members[0],
      id: 'mem-ast',
      displayName: 'Dani Assistente',
      email: 'dani@sem-login.invalid',
      roleName: 'ASSISTANT',
      seniorityTier: null,
      isBridalAssistant: true,
      categories: [],
    };
    renderPage([membersMock([assistant]), categoriesMock]);
    const row = (await screen.findByText('Dani Assistente')).closest('tr')!;
    expect(within(row).getByText('Assistente')).toBeInTheDocument();
    openDropdown(within(row).getByRole('button', { name: 'Ações' }));
    expect(await screen.findByText('Desativar')).toBeInTheDocument();
    expect(screen.queryByText('Gerar nova senha provisória')).toBeNull();
  });

  it('closes the actions menu when an action opens its dialog, so it does not reappear afterwards', async () => {
    renderPage();
    await screen.findByText('Ana Silva');

    const row = screen.getByText('Ana Silva').closest('tr')!;
    openDropdown(within(row).getByRole('button', { name: 'Ações' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Editar' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await waitFor(() => {
      // hidden: o dialog modal marca o resto da página como aria-hidden.
      expect(screen.queryByRole('menu', { hidden: true })).toBeNull();
    });
  });

  it('shows an empty state with a register CTA when there are no members', async () => {
    renderPage([membersMock([]), categoriesMock]);

    expect(
      await screen.findByText('Nenhum profissional cadastrado'),
    ).toBeInTheDocument();
    // Header CTA + empty-state CTA both read "Cadastrar profissional".
    expect(
      screen.getAllByRole('button', { name: 'Cadastrar profissional' }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('opens CreateMemberDialog from the header CTA', async () => {
    renderPage();
    await screen.findByText('Ana Silva');

    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar profissional' }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Cadastrar profissional' }),
      ).toBeInTheDocument();
    });
  });
});
