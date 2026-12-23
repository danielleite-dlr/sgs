import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { CashForecastQuery } from '../api/forecast.api';
import { PrevisaoPage } from '../pages/PrevisaoPage';

const item = (over: Record<string, unknown>) => ({
  __typename: 'ForecastItem',
  date: '2026-11-06',
  kind: 'appointment',
  direction: 'in',
  amount: '100.00',
  label: 'Item',
  refId: null,
  overdue: false,
  noRule: false,
  withoutProfessional: false,
  costGroup: null,
  ...over,
});

const bucket = (start: string, end: string) => ({
  __typename: 'ForecastBucket',
  start,
  end,
  inflow: '300.00',
  outflow: '100.00',
  balance: '200.00',
  overdueInflow: '0.00',
  professionalOutflow: '12.34',
  operationalOutflow: '56.78',
  fixedOutflow: '30.88',
});

const data = {
  __typename: 'CashForecast',
  from: '2026-11-05',
  to: '2026-11-19',
  timezone: 'America/Sao_Paulo',
  inflowTotal: '300.00',
  outflowTotal: '100.00',
  balance: '200.00',
  overdueInflowTotal: '50.00',
  professionalOutflowTotal: '12.34',
  operationalOutflowTotal: '56.78',
  fixedOutflowTotal: '30.88',
  noRuleCount: 2,
  withoutProfessionalCount: 1,
  buckets: [bucket('2026-11-05', '2026-11-12'), bucket('2026-11-12', '2026-11-19')],
  items: [
    item({ kind: 'appointment', label: 'Corte da Ana' }),
    item({ kind: 'contract_installment', label: 'Parcela 2/3', overdue: true, refId: 'ct-9' }),
    item({ kind: 'contract_balance', label: 'Restante noiva', refId: 'ct-9' }),
    item({
      kind: 'commission',
      direction: 'out',
      costGroup: 'professional',
      label: 'Comissão Bia',
      withoutProfessional: true,
      noRule: true,
    }),
    item({ kind: 'fixed_expense', direction: 'out', costGroup: 'fixed', label: 'Aluguel', date: '2026-11-07' }),
    item({
      kind: 'package_cost',
      direction: 'out',
      costGroup: 'operational',
      label: 'Lanche — CT-1',
      amount: '56.78',
      date: '2026-11-08',
    }),
  ],
};

function renderPage(
  seen: Array<{ from: string; to: string }> = [],
  seenVariables: Array<Record<string, string>> = [],
) {
  // Um mock por consulta esperada (30 dias + trocas de período); cada um registra as variáveis recebidas.
  const mock = () => ({
    request: { query: CashForecastQuery },
    variableMatcher: (v: Record<string, string>) => {
      seenVariables.push(v);
      seen.push({ from: v.from, to: v.to });
      return true;
    },
    result: { data: { cashForecast: data } },
  });
  return render(
    <MockedProvider mocks={[mock(), mock(), mock(), mock()]}>
      <MemoryRouter>
        <PrevisaoPage />
      </MemoryRouter>
    </MockedProvider>,
  );
}

describe('PrevisaoPage', () => {
  beforeEach(() => {
    useAuthStore.setState({ roleName: 'ADMIN', permissions: [] });
  });

  it('mostra origens, marcações, aviso e semana vazia', async () => {
    renderPage();
    expect(await screen.findByText('Semana 1 · 05/11 – 11/11')).toBeInTheDocument();
    for (const t of ['Agendamento', 'Parcela de contrato', 'Restante de contrato', 'Comissão', 'Despesa fixa']) {
      expect(screen.getAllByText(t).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByText('em atraso').length).toBeGreaterThan(0);
    expect(screen.getByText('estimada — sem profissional definido')).toBeInTheDocument();
    expect(screen.getByText('sem regra de comissão')).toBeInTheDocument();
    expect(screen.getByText(/2 comissão\(ões\) sem regra cadastrada/)).toBeInTheDocument();
    expect(screen.getByText('Nada previsto nesta semana.')).toBeInTheDocument();
  });

  it('a linha de contrato abre a tela do contrato, onde dá para editar', async () => {
    renderPage();
    const links = await screen.findAllByTestId('forecast-contract-link');
    expect(links).toHaveLength(2);
    for (const l of links) expect(l).toHaveAttribute('href', '/contratos/ct-9');
    expect(links.map((l) => l.textContent)).toEqual(['Parcela 2/3', 'Restante noiva']);
    // o que não vem de contrato continua sendo texto
    expect(screen.getByText('Corte da Ana').tagName).toBe('SPAN');
  });

  it('sem o módulo de contratos, a linha fica só como texto', async () => {
    useAuthStore.setState({
      access: {
        items: [
          { id: 'financeiro', enabled: true, permissions: [] },
          { id: 'contratos', enabled: false, permissions: [] },
        ],
        permissions: ['financial.read'],
      } as never,
    });
    renderPage();
    expect(await screen.findByText('Restante noiva')).toBeInTheDocument();
    expect(screen.queryByTestId('forecast-contract-link')).not.toBeInTheDocument();
    useAuthStore.setState({ access: null });
  });

  it('mostra as saídas por grupo de custo no resumo, nas semanas e na tabela', async () => {
    renderPage();
    const summary = await screen.findByTestId('forecast-cost-groups');
    expect(within(summary).getByText('Custo profissional')).toBeInTheDocument();
    expect(within(summary).getByText('R$ 12,34')).toBeInTheDocument();
    expect(within(summary).getByText('Custo operacional')).toBeInTheDocument();
    expect(within(summary).getByText('R$ 56,78')).toBeInTheDocument();
    expect(within(summary).getByText('Custo fixo')).toBeInTheDocument();
    expect(within(summary).getByText('R$ 30,88')).toBeInTheDocument();
    expect(screen.getByTestId('forecast-week-groups-1')).toHaveTextContent(
      'Custo profissional R$ 12,34 · Custo operacional R$ 56,78 · Custo fixo R$ 30,88',
    );
    expect(screen.getByText('Outro custo do pacote')).toBeInTheDocument();
    expect(screen.getByText('Lanche — CT-1')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Grupo/, hidden: true })).toBeInTheDocument();
    expect(screen.getAllByText('Custo operacional').length).toBeGreaterThan(1);
  });

  describe('filtro de período', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-11-06T15:00:00Z'));
    });
    afterEach(() => vi.useRealTimers());

    it('abre em 30 dias por padrão e troca para 7 e 15 dias', async () => {
      const seen: Array<{ from: string; to: string }> = [];
      renderPage(seen);
      expect(screen.getByTestId('forecast-preset-30')).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByTestId('forecast-range')).toHaveTextContent('Período: 06/11/2026 a 05/12/2026');
      await waitFor(() => expect(seen).toContainEqual({ from: '2026-11-06', to: '2026-12-06' }));

      fireEvent.click(screen.getByTestId('forecast-preset-7'));
      expect(screen.getByTestId('forecast-preset-7')).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByTestId('forecast-range')).toHaveTextContent('Período: 06/11/2026 a 12/11/2026');
      await waitFor(() => expect(seen).toContainEqual({ from: '2026-11-06', to: '2026-11-13' }));

      fireEvent.click(screen.getByTestId('forecast-preset-15'));
      await waitFor(() => expect(seen).toContainEqual({ from: '2026-11-06', to: '2026-11-21' }));
    });

    it('personalizado consulta o período digitado (fim inclusivo)', async () => {
      const seen: Array<{ from: string; to: string }> = [];
      renderPage(seen);
      fireEvent.click(screen.getByTestId('forecast-preset-custom'));
      expect(screen.getByTestId('forecast-custom-apply')).toBeDisabled();
      fireEvent.change(screen.getByTestId('forecast-custom-from'), { target: { value: '10/11/2026' } });
      fireEvent.change(screen.getByTestId('forecast-custom-to'), { target: { value: '20/12/2026' } });
      fireEvent.click(screen.getByTestId('forecast-custom-apply'));
      expect(screen.getByTestId('forecast-range')).toHaveTextContent('Período: 10/11/2026 a 20/12/2026');
      await waitFor(() => expect(seen).toContainEqual({ from: '2026-11-10', to: '2026-12-21' }));
    });
  });

  it('ATTENDANT vê mensagem de falta de permissão', () => {
    useAuthStore.setState({ roleName: 'ATTENDANT', permissions: [] });
    renderPage();
    expect(screen.getByText('Você não tem acesso ao financeiro.')).toBeInTheDocument();
  });

  it('combina os filtros de natureza e origem sem perder o período', async () => {
    const seenVariables: Array<Record<string, string>> = [];
    renderPage([], seenVariables);
    await screen.findByTestId('forecast-totals');

    fireEvent.click(screen.getByTestId('forecast-nature-filter'));
    fireEvent.click(await screen.findByRole('option', { name: 'Saídas' }));
    fireEvent.click(screen.getByTestId('forecast-origin-filter'));
    fireEvent.click(await screen.findByRole('option', { name: 'Pagamento de profissionais' }));

    await waitFor(() =>
      expect(seenVariables).toContainEqual({
        from: expect.any(String),
        to: expect.any(String),
        nature: 'OUT',
        origin: 'PROFESSIONAL_PAYMENT',
      }),
    );
  });
});
