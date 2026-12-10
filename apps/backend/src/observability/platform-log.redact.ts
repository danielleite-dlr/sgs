/**
 * Quick 261209-log: o que pode entrar no log de plataforma.
 *
 * Log é dado que fica meses e é lido fora do contexto. Então **nunca** guardamos
 * senha, token, nem dado pessoal de cliente do salão: das variáveis do GraphQL
 * guardamos só a lista de chaves, com o valor redigido. O que serve para
 * investigar é a operação, o código, a mensagem e o stack.
 */

export const MESSAGE_MAX = 2000;
export const STACK_MAX = 8000;
export const URL_MAX = 500;
export const USER_AGENT_MAX = 255;

/** Chaves cujo valor nunca é guardado, nem redigido parcialmente. */
const SECRET_KEY = /(senha|password|token|secret|authorization|cookie|cpf|cnpj|card|cvv)/i;

export function truncate(value: string, max: number): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max)}… (+${value.length - max} caracteres)`;
}

/** Texto de fora (mensagem de erro do navegador, URL) sem quebra de linha nem controle. */
export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const flat = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
  if (flat === '') return null;
  return truncate(flat, max);
}

/**
 * Nomes das variáveis da operação, com o valor substituído. Serve para saber
 * que a chamada tinha `comandaId` sem guardar qual comanda era.
 */
export function redactVariables(
  variables: unknown,
): Record<string, string> | null {
  if (variables === null || typeof variables !== 'object') return null;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(variables as Record<string, unknown>)) {
    if (SECRET_KEY.test(key)) {
      out[key] = '[segredo]';
      continue;
    }
    if (value === null || value === undefined) {
      out[key] = 'vazio';
      continue;
    }
    if (Array.isArray(value)) {
      out[key] = `lista(${value.length})`;
      continue;
    }
    if (typeof value === 'object') {
      const keys = Object.keys(value as Record<string, unknown>)
        .filter((k) => !SECRET_KEY.test(k))
        .slice(0, 20);
      out[key] = keys.length > 0 ? `objeto{${keys.join(', ')}}` : 'objeto';
      continue;
    }
    out[key] = typeof value;
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** E-mail guardado em log de acesso: minúsculo, cortado, e só se parecer e-mail. */
export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return null;
  return truncate(email, 255);
}
