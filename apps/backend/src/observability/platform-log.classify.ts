/**
 * Quick 261209-log: separar falha de resposta.
 *
 * O SGS responde erro de negócio dentro do payload (`errors: [UserError]`), que
 * nem chega aqui. O que chega como erro GraphQL e é *esperado* — validação,
 * sessão vencida, falta de permissão — também não é falha do sistema: se entrar
 * no log, a tela de erros vira ruído e a falha real se esconde no meio.
 */

/** Códigos que são resposta normal da API, não defeito. */
export const EXPECTED_CODES = new Set([
  'GRAPHQL_VALIDATION_FAILED',
  'GRAPHQL_PARSE_FAILED',
  'BAD_USER_INPUT',
  'BAD_REQUEST',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'INTROSPECTION_DISABLED',
  'PERSISTED_QUERY_NOT_FOUND',
  'PERSISTED_QUERY_NOT_SUPPORTED',
]);

export function isExpectedGraphqlError(error: {
  extensions?: Record<string, unknown> | null;
}): boolean {
  const ext = error.extensions ?? {};
  const code = typeof ext['code'] === 'string' ? ext['code'] : null;
  if (code && EXPECTED_CODES.has(code)) return true;
  const original = ext['originalError'];
  const status =
    original && typeof original === 'object'
      ? (original as { statusCode?: unknown }).statusCode
      : undefined;
  // 4xx é o cliente pedindo errado; 5xx é nosso.
  return typeof status === 'number' && status >= 400 && status < 500;
}

/** Status HTTP que vale registrar nos controllers REST: só falha de servidor. */
export function isServerFailureStatus(status: number): boolean {
  return status >= 500;
}
