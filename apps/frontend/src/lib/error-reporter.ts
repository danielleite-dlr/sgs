/**
 * Quick 261209-log: a tela reporta a própria quebra para o log de plataforma.
 *
 * Teto e dedupe existem porque quebra na tela se repete: um erro dentro de um
 * `render` dispara a cada repintura, e sem freio um único defeito enche o log
 * (e a rota pública) sozinho. O envio é "melhor esforço": se falhar, cala — não
 * faz sentido reportar que não deu para reportar.
 */

const MAX_POR_SESSAO = 5;
const MESSAGE_MAX = 1000;
const STACK_MAX = 4000;

let enviados = 0;
const jaVistos = new Set<string>();

function endpoint(): string {
  const base = import.meta.env.VITE_API_URL ?? '';
  return `${base}/public/client-errors`;
}

/** Só para os testes: zera o teto e o dedupe entre casos. */
export function resetErrorReporter(): void {
  enviados = 0;
  jaVistos.clear();
}

export interface ClientErrorReport {
  message: string;
  stack?: string | null;
  component?: string | null;
}

export function reportClientError(report: ClientErrorReport): void {
  const message = (report.message ?? '').trim().slice(0, MESSAGE_MAX);
  if (message === '') return;
  if (enviados >= MAX_POR_SESSAO) return;

  // A mesma quebra no mesmo lugar conta uma vez por sessão.
  const chave = `${report.component ?? ''}|${message}`;
  if (jaVistos.has(chave)) return;
  jaVistos.add(chave);
  enviados += 1;

  void fetch(endpoint(), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message,
      stack: report.stack ? String(report.stack).slice(0, STACK_MAX) : null,
      component: report.component ?? null,
      url: window.location?.href ?? null,
    }),
    keepalive: true,
  }).catch(() => {
    /* melhor esforço: a tela não muda por causa do log */
  });
}

/** Liga os dois casos que o ErrorBoundary não pega: erro solto e promise rejeitada. */
export function installGlobalErrorReporter(target: Window = window): () => void {
  const onError = (event: ErrorEvent): void => {
    reportClientError({
      message: event.message || 'Erro sem mensagem',
      stack: event.error instanceof Error ? event.error.stack : null,
      component: 'window.onerror',
    });
  };
  const onRejection = (event: PromiseRejectionEvent): void => {
    const reason = event.reason;
    reportClientError({
      message:
        reason instanceof Error
          ? reason.message
          : `Promise rejeitada: ${String(reason)}`,
      stack: reason instanceof Error ? reason.stack : null,
      component: 'unhandledrejection',
    });
  };
  target.addEventListener('error', onError as EventListener);
  target.addEventListener('unhandledrejection', onRejection as EventListener);
  return () => {
    target.removeEventListener('error', onError as EventListener);
    target.removeEventListener('unhandledrejection', onRejection as EventListener);
  };
}
