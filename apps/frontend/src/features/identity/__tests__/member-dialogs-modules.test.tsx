import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing';
import '@/infrastructure/i18n';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { accessWithout } from '@/features/access/__tests__/access-fixture';
import { MODULE_IDS } from '@/features/access/modules';
import { CategoriesQuery } from '@/features/catalog/api/categorias.api';
import { CreateMemberDialog } from '../components/CreateMemberDialog';

const categoriesMock = {
  request: { query: CategoriesQuery },
  result: { data: { categories: [] } },
};

function setModules(modules: readonly string[]) {
  useAuthStore.getState().setAccess(accessWithout([], ['agenda'], modules));
}

function renderCreate() {
  return render(
    <MockedProvider mocks={[categoriesMock]} addTypename={false}>
      <CreateMemberDialog
        open
        onClose={vi.fn()}
        callerRoleName="ADMIN"
        defaultRoleName="PROFESSIONAL"
      />
    </MockedProvider>,
  );
}

async function roleOptionNames(): Promise<string[]> {
  fireEvent.click(screen.getByRole('combobox', { name: /Papel/ }));
  const options = await screen.findAllByRole('option');
  return options.map((o) => o.textContent ?? '');
}

describe('Cadastro de profissional por módulo (fase 13)', () => {
  afterEach(() => useAuthStore.getState().clearSession());

  it('sem Eventos e noivas: sem campos de noiva, sem Fixa e sem o papel Assistente', async () => {
    setModules(MODULE_IDS.filter((m) => m !== 'eventos' && m !== 'contratos'));
    renderCreate();
    expect(screen.queryByTestId('member-bridal-assistant')).toBeNull();
    expect(screen.queryByTestId('member-serves-bridal')).toBeNull();
    expect(screen.queryByTestId('member-fixed')).toBeNull();
    expect(await roleOptionNames()).not.toContain('Assistente');
  });

  it('com Eventos e noivas: campos de noiva e papel Assistente continuam', async () => {
    setModules(MODULE_IDS);
    renderCreate();
    expect(screen.getByTestId('member-bridal-assistant')).toBeInTheDocument();
    expect(screen.getByTestId('member-serves-bridal')).toBeInTheDocument();
    expect(screen.getByTestId('member-fixed')).toBeInTheDocument();
    expect(await roleOptionNames()).toContain('Assistente');
  });
});
