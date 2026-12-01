import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import LandingPage from '../pages/LandingPage';

function renderLanding() {
  return render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  );
}

describe('LandingPage', () => {
  beforeEach(() => {
    Element.prototype.scrollBy = vi.fn();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renderiza o h1 e os títulos principais', () => {
    renderLanding();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Agenda, comanda e caixa do seu studio no mesmo lugar.',
      }),
    ).toBeInTheDocument();
    for (const title of [
      'Um sistema para cada jeito de atender beleza',
      'Do primeiro contato ao fechamento do caixa',
      'O cronograma da noiva e das madrinhas montado sozinho',
      'Quem já organizou o studio com o Gestor Beauty',
      'Mais do que um sistema',
      'Dúvidas antes de começar',
      'Deixe o caderno de lado e comece hoje',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument();
    }
  });

  it('aponta "Já sou cliente" para /login', () => {
    renderLanding();
    const links = screen.getAllByRole('link', { name: 'Já sou cliente', hidden: true });
    expect(links.length).toBeGreaterThanOrEqual(1);
    for (const link of links) expect(link).toHaveAttribute('href', '/login');
  });

  it('mostra 8 depoimentos de exemplo, o aviso provisório e rola o carrossel', async () => {
    const user = userEvent.setup();
    renderLanding();
    for (let n = 1; n <= 8; n++) {
      expect(screen.getByRole('article', { name: `Depoimento ${n} de 8` })).toBeInTheDocument();
    }
    expect(screen.getByText('Estrutura provisória.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Próximo depoimento' }));
    await user.click(screen.getByRole('button', { name: 'Depoimento anterior' }));
    expect(Element.prototype.scrollBy).toHaveBeenCalledTimes(2);
  });

  it('abas: clique e teclado trocam o painel e o foco', async () => {
    const user = userEvent.setup();
    renderLanding();
    const list = screen.getByRole('tablist', { name: 'Diferenciais' });
    const tabs = within(list).getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Suporte' })).toBeVisible();

    await user.click(screen.getByRole('tab', { name: 'Segurança' }));
    expect(screen.getByRole('tabpanel', { name: 'Segurança' })).toBeVisible();
    expect(screen.queryByRole('tabpanel', { name: 'Suporte' })).not.toBeInTheDocument();

    await user.click(tabs[0]);
    tabs[0].focus();
    await user.keyboard('{ArrowRight}');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveFocus();
    await user.keyboard('{End}');
    expect(tabs[4]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[4]).toHaveFocus();
    await user.keyboard('{Home}');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1, -1, -1]);
  });

  it('FAQ tem 5 perguntas em details/summary', () => {
    const { container } = renderLanding();
    const details = container.querySelectorAll('details');
    expect(details).toHaveLength(5);
    for (const d of details) expect(d.querySelector('summary')).not.toBeNull();
  });

  it('menu mobile abre e fecha', async () => {
    const user = userEvent.setup();
    renderLanding();
    const button = screen.getByRole('button', { name: 'Abrir menu' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('navigation', { name: 'Principal (celular)' })).toBeNull();

    await user.click(button);
    const toggle = screen.getByRole('button', { name: 'Fechar menu' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const nav = screen.getByRole('navigation', { name: 'Principal (celular)' });
    expect(nav).toBeVisible();

    await user.click(within(nav).getByRole('link', { name: 'Soluções' }));
    expect(screen.getByRole('button', { name: 'Abrir menu' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
});
