import { afterEach, describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing';
import '@/infrastructure/i18n/index';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { CommissionRuleForm } from '../components/CommissionRuleForm';
import { MembersQuery } from '../api/members.api';
import { ServicesQuery } from '../api/servicos.api';

// Empresa nova: nenhuma profissional ainda.
const mocks = [
  { request: { query: MembersQuery }, result: { data: { members: [] } } },
  { request: { query: ServicesQuery, variables: {} }, result: { data: { services: [] } } },
];

function renderForm() {
  return render(
    <MockedProvider mocks={mocks} addTypename={false}>
      <CommissionRuleForm
        onClose={() => {}}
        prefilledScope={{ scopeType: 'member_service', serviceId: 'svc-1' }}
        lockScope
      />
    </MockedProvider>,
  );
}

describe('Comissão por profissional — cadastrar profissional na hora', () => {
  afterEach(() => useAuthStore.setState({ roleName: null }));

  it('Admin vê "Cadastrar profissional" e abre o cadastro já como Profissional', async () => {
    useAuthStore.setState({ roleName: 'ADMIN' });
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: /Cadastrar profissional/ }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getAllByText(/Profissional/).length).toBeGreaterThan(0);
  });

  it('quem não pode cadastrar equipe não vê o botão', () => {
    useAuthStore.setState({ roleName: 'PROFESSIONAL' });
    renderForm();
    expect(screen.queryByRole('button', { name: /Cadastrar profissional/ })).toBeNull();
  });
});
