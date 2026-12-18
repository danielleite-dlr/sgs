import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Contato } from '@/sections/Contato';

/** Preenche os quatro campos com dados válidos. */
async function preencher(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Nome'), 'Jéssica Seixas');
  await user.type(screen.getByLabelText('Telefone (WhatsApp)'), '(11) 98888-7777');
  await user.type(screen.getByLabelText('E-mail'), 'jessica@studio.com.br');
  await user.selectOptions(screen.getByLabelText('Segmento'), 'salao');
}

const enviar = () => screen.getByRole('button', { name: 'Quero testar' });

describe('Formulário de contato', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('oferece os cinco segmentos do negócio', () => {
    render(<Contato />);
    const select = screen.getByLabelText('Segmento') as HTMLSelectElement;
    expect([...select.options].map((o) => o.textContent)).toEqual([
      'Escolha…',
      'Salão de beleza',
      'Clínica de estética',
      'Esmalteria',
      'Studio de noivas',
      'Outros',
    ]);
  });

  it('não envia nada e aponta cada campo quando está tudo vazio', async () => {
    const user = userEvent.setup();
    render(<Contato />);
    await user.click(enviar());
    expect(await screen.findByText('Informe seu nome.')).toBeInTheDocument();
    expect(screen.getByText(/Informe DDD e número/)).toBeInTheDocument();
    expect(screen.getByText('Informe um e-mail válido.')).toBeInTheDocument();
    expect(screen.getByText('Escolha o segmento do seu negócio.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('leva o foco para o primeiro campo com erro', async () => {
    const user = userEvent.setup();
    render(<Contato />);
    await user.click(enviar());
    expect(screen.getByLabelText('Nome')).toHaveFocus();
  });

  it('recusa telefone sem DDD', async () => {
    const user = userEvent.setup();
    render(<Contato />);
    await preencher(user);
    await user.clear(screen.getByLabelText('Telefone (WhatsApp)'));
    await user.type(screen.getByLabelText('Telefone (WhatsApp)'), '98888-7777');
    await user.click(enviar());
    expect(await screen.findByText(/Informe DDD e número/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('apaga o erro do campo assim que a pessoa corrige', async () => {
    const user = userEvent.setup();
    render(<Contato />);
    await user.click(enviar());
    expect(await screen.findByText('Informe seu nome.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Nome'), 'Jé');
    expect(screen.queryByText('Informe seu nome.')).not.toBeInTheDocument();
  });

  it('manda os quatro campos e o honeypot para o endpoint público', async () => {
    const user = userEvent.setup();
    render(<Contato />);
    await preencher(user);
    await user.click(enviar());

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, opcoes] = fetchMock.mock.calls[0];
    expect(url).toBe('/public/site-leads');
    expect(opcoes.method).toBe('POST');
    expect(JSON.parse(opcoes.body)).toEqual({
      fullName: 'Jéssica Seixas',
      phone: '(11) 98888-7777',
      email: 'jessica@studio.com.br',
      segment: 'salao',
      website: '',
    });
  });

  it('troca o formulário pela confirmação quando o envio dá certo', async () => {
    const user = userEvent.setup();
    render(<Contato />);
    await preencher(user);
    await user.click(enviar());
    expect(await screen.findByRole('status')).toHaveTextContent('Recebemos seu contato');
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument();
  });

  it('mostra a mensagem do backend quando o envio falha, sem perder o que foi digitado', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({ code: 'PHONE_INVALID', message: 'Telefone inválido.' }),
    });
    const user = userEvent.setup();
    render(<Contato />);
    await preencher(user);
    await user.click(enviar());
    expect(await screen.findByRole('alert')).toHaveTextContent('Telefone inválido.');
    expect(screen.getByLabelText('Nome')).toHaveValue('Jéssica Seixas');
  });

  it('avisa sem detalhe técnico quando a rede cai', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const user = userEvent.setup();
    render(<Contato />);
    await preencher(user);
    await user.click(enviar());
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
