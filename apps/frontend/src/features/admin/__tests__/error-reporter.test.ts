// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  installGlobalErrorReporter,
  reportClientError,
  resetErrorReporter,
} from '@/lib/error-reporter';

describe('reportClientError', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    resetErrorReporter();
    fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('manda a quebra para a rota pública com o endereço da tela', () => {
    reportClientError({ message: 'TypeError: x', stack: 'at y', component: 'Agenda' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/public/client-errors');
    const body = JSON.parse((init as { body: string }).body);
    expect(body).toMatchObject({ message: 'TypeError: x', stack: 'at y', component: 'Agenda' });
    expect(body.url).toBeTruthy();
  });

  it('a mesma quebra no mesmo lugar conta uma vez', () => {
    reportClientError({ message: 'igual', component: 'Agenda' });
    reportClientError({ message: 'igual', component: 'Agenda' });
    reportClientError({ message: 'igual', component: 'Comanda' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('para no teto de 5 por sessão (um defeito não enche o log sozinho)', () => {
    for (let i = 0; i < 12; i++) reportClientError({ message: `erro ${i}` });
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('mensagem vazia não vira linha de log', () => {
    reportClientError({ message: '   ' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('falha de rede no envio não propaga (a tela não muda por causa do log)', () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    expect(() => reportClientError({ message: 'erro' })).not.toThrow();
  });
});

describe('installGlobalErrorReporter', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    resetErrorReporter();
    fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('pega erro solto e promise rejeitada, e para de pegar depois do desligamento', () => {
    const desligar = installGlobalErrorReporter(window);

    window.dispatchEvent(
      new ErrorEvent('error', { message: 'erro solto', error: new Error('erro solto') }),
    );
    const rejection = new Event('unhandledrejection') as Event & { reason?: unknown };
    rejection.reason = new Error('promise quebrada');
    window.dispatchEvent(rejection);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const componentes = fetchMock.mock.calls.map(
      ([, init]) => JSON.parse((init as { body: string }).body).component,
    );
    expect(componentes).toEqual(['window.onerror', 'unhandledrejection']);

    desligar();
    window.dispatchEvent(new ErrorEvent('error', { message: 'depois de desligar' }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
