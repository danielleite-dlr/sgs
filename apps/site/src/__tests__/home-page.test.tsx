import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HomePage from '@/pages/HomePage';

// Rede de segurança: um teste que estoure o tempo com relógio falso deixaria
// todos os seguintes pendurados, porque o `finally` dele não chega a rodar.
afterEach(() => {
  vi.useRealTimers();
});

describe('Home do site', () => {
  it('abre com a promessa principal e os dois botões do topo', () => {
    render(<HomePage />);
    expect(
      screen.getByRole('heading', { level: 1, name: /Agenda cheia e caixa batendo no fim do dia\./i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Testar grátis por 7 dias/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver como funciona/i })).toBeInTheDocument();
  });

  it('mostra as seções da página aprovada', () => {
    render(<HomePage />);
    for (const titulo of [
      /Tudo que o balcão faz no papel, aqui faz sozinho\./i,
      /Cada negócio de beleza tem seu ritmo\./i,
      /Em uma tarde o salão está rodando\./i,
      /Nasceu dentro de um studio de beleza de verdade\./i,
      /Conte do seu negócio e a gente te chama\./i,
      /Perguntas frequentes\./i,
    ]) {
      expect(screen.getByRole('heading', { name: titulo })).toBeInTheDocument();
    }
  });

  it('lista os quatro segmentos com foto descrita', () => {
    render(<HomePage />);
    expect(screen.getByAltText('Profissional fazendo escova em cliente')).toBeInTheDocument();
    expect(screen.getByAltText('Esteticista em atendimento facial')).toBeInTheDocument();
    expect(screen.getByAltText('Mãos com esmaltação em gel')).toBeInTheDocument();
    expect(screen.getByAltText('Noiva sendo maquiada')).toBeInTheDocument();
  });

  it('não mostra mais preço nenhum na home (D-15.2)', () => {
    render(<HomePage />);
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Solo' })).not.toBeInTheDocument();
  });

  it('responde às perguntas frequentes em blocos que abrem', () => {
    render(<HomePage />);
    const pergunta = screen.getByText('Preciso instalar alguma coisa?');
    expect(pergunta.tagName).toBe('SUMMARY');
    expect(
      screen.getByText(/funciona no navegador do computador e do celular/i),
    ).toBeInTheDocument();
  });

  it('mantém à vista o que ainda falta preencher', () => {
    render(<HomePage />);
    expect(screen.getByText('[Depoimentos reais das primeiras clientes]')).toBeInTheDocument();
    expect(screen.getByText('[WhatsApp de atendimento]')).toBeInTheDocument();
  });

  it('leva ao sistema por "Entrar" e ao formulário pelo topo', () => {
    render(<HomePage />);
    const cabecalho = screen.getByRole('banner');
    expect(within(cabecalho).getByRole('link', { name: 'Entrar' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(within(cabecalho).getByRole('link', { name: 'Testar grátis' })).toHaveAttribute(
      'href',
      '#comecar',
    );
  });

  it('todo botão de teste grátis desce para o formulário', () => {
    const { container } = render(<HomePage />);
    // Antes todos apontavam para #teste, o bloco escuro do fim, que não pedia
    // nada: quem clicava chegava num lugar sem campo para preencher.
    const ctas = Array.from(container.querySelectorAll('a[href^="#"]')).filter((a) =>
      /testar grátis|começar/i.test(a.textContent ?? ''),
    );
    expect(ctas.length).toBeGreaterThanOrEqual(5);
    for (const cta of ctas) expect(cta).toHaveAttribute('href', '#comecar');
    expect(container.querySelector('#comecar')).not.toBeNull();
  });
});

describe('Carrossel de funcionalidades', () => {
  it('abre na Agenda e marca só uma aba como selecionada', () => {
    render(<HomePage />);
    const abas = screen.getAllByRole('tab');
    expect(abas).toHaveLength(6);
    expect(abas[0]).toHaveAttribute('aria-selected', 'true');
    expect(abas.filter((a) => a.getAttribute('aria-selected') === 'true')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: /Toda a equipe numa tela só\./i })).toBeInTheDocument();
    expect(screen.getByText('1 / 6')).toBeInTheDocument();
  });

  it('passa de aba sozinho a cada 3 segundos', () => {
    vi.useFakeTimers();
    try {
      render(<HomePage />);
      expect(screen.getByRole('tab', { name: 'Agenda' })).toHaveAttribute('aria-selected', 'true');
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.getByRole('tab', { name: 'Noivas e eventos' })).toHaveAttribute('aria-selected', 'true');
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.getByRole('tab', { name: 'Contratos' })).toHaveAttribute('aria-selected', 'true');
    } finally {
      vi.useRealTimers();
    }
  });

  it('para de passar sozinho depois que a pessoa escolhe uma aba', () => {
    vi.useFakeTimers();
    try {
      render(<HomePage />);
      // fireEvent não leva ponteiro nem foco junto, então o que segura o giro
      // aqui é a escolha da aba, e não a pausa de quem está com o mouse em cima.
      fireEvent.click(screen.getByRole('tab', { name: 'Financeiro' }));
      act(() => vi.advanceTimersByTime(9000));
      expect(screen.getByRole('tab', { name: 'Financeiro' })).toHaveAttribute('aria-selected', 'true');
    } finally {
      vi.useRealTimers();
    }
  });

  it('troca de tela ao clicar numa aba', async () => {
    const user = userEvent.setup();
    render(<HomePage />);
    await user.click(screen.getByRole('tab', { name: 'Contratos' }));
    expect(screen.getByRole('heading', { name: /Sinal, saldo e prazo de cada noiva\./i })).toBeInTheDocument();
    expect(screen.getByText('3 / 6')).toBeInTheDocument();
  });

  it('anda com as setas e dá a volta no fim', async () => {
    const user = userEvent.setup();
    render(<HomePage />);
    await user.click(screen.getByRole('button', { name: 'Funcionalidade anterior' }));
    expect(screen.getByText('6 / 6')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Quanto vai entrar e quanto vai sair\./i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Próxima funcionalidade' }));
    expect(screen.getByText('1 / 6')).toBeInTheDocument();
  });

  it('navega pelo teclado, como um conjunto de abas deve fazer', async () => {
    const user = userEvent.setup();
    render(<HomePage />);
    const primeira = screen.getByRole('tab', { name: 'Agenda' });
    primeira.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Noivas e eventos' })).toHaveFocus();
    expect(screen.getByText('2 / 6')).toBeInTheDocument();
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Financeiro' })).toHaveFocus();
    expect(screen.getByText('6 / 6')).toBeInTheDocument();
  });

  it('liga cada aba ao painel que ela controla', () => {
    render(<HomePage />);
    const aba = screen.getByRole('tab', { name: 'Agenda' });
    const painel = screen.getByRole('tabpanel');
    expect(aba).toHaveAttribute('aria-controls', painel.id);
    expect(painel).toHaveAttribute('aria-labelledby', aba.id);
  });
});

describe('Cabeçalho no celular', () => {
  it('nasce com o menu fechado', () => {
    render(<HomePage />);
    const botao = screen.getByRole('button', { name: 'Abrir menu' });
    expect(botao).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('menu-do-site')).toHaveAttribute('hidden');
  });

  it('abre e fecha o menu pelo botão', async () => {
    const user = userEvent.setup();
    render(<HomePage />);
    await user.click(screen.getByRole('button', { name: 'Abrir menu' }));
    const botao = screen.getByRole('button', { name: 'Fechar menu' });
    expect(botao).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('menu-do-site')).not.toHaveAttribute('hidden');
    await user.click(botao);
    expect(screen.getByRole('button', { name: 'Abrir menu' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('fecha o menu ao escolher um destino', async () => {
    const user = userEvent.setup();
    render(<HomePage />);
    await user.click(screen.getByRole('button', { name: 'Abrir menu' }));
    const menu = screen.getByRole('navigation', { name: 'Principal (celular)' });
    await user.click(within(menu).getByRole('link', { name: 'Fale com a gente' }));
    expect(document.getElementById('menu-do-site')).toHaveAttribute('hidden');
  });

  it('liga o botão ao painel que ele controla', () => {
    render(<HomePage />);
    expect(screen.getByRole('button', { name: 'Abrir menu' })).toHaveAttribute(
      'aria-controls',
      'menu-do-site',
    );
  });
});
