import {
  isExpectedGraphqlError,
  isServerFailureStatus,
} from './platform-log.classify';

describe('isExpectedGraphqlError', () => {
  it('erro esperado da API não é falha do sistema', () => {
    for (const code of [
      'GRAPHQL_VALIDATION_FAILED',
      'BAD_USER_INPUT',
      'UNAUTHENTICATED',
      'FORBIDDEN',
      'INTROSPECTION_DISABLED',
    ]) {
      expect(isExpectedGraphqlError({ extensions: { code } })).toBe(true);
    }
  });

  it('401 e 403 vindos do originalError também ficam fora', () => {
    expect(
      isExpectedGraphqlError({
        extensions: { code: 'UNAUTHENTICATED', originalError: { statusCode: 401 } },
      }),
    ).toBe(true);
    expect(
      isExpectedGraphqlError({ extensions: { originalError: { statusCode: 403 } } }),
    ).toBe(true);
  });

  it('falha de verdade entra no log', () => {
    expect(isExpectedGraphqlError({ extensions: { code: 'INTERNAL_SERVER_ERROR' } })).toBe(false);
    expect(
      isExpectedGraphqlError({ extensions: { originalError: { statusCode: 500 } } }),
    ).toBe(false);
    expect(isExpectedGraphqlError({ extensions: {} })).toBe(false);
    expect(isExpectedGraphqlError({ extensions: null })).toBe(false);
    expect(isExpectedGraphqlError({})).toBe(false);
  });
});

describe('isServerFailureStatus', () => {
  it('só 5xx conta como falha de servidor', () => {
    expect(isServerFailureStatus(500)).toBe(true);
    expect(isServerFailureStatus(503)).toBe(true);
    expect(isServerFailureStatus(404)).toBe(false);
    expect(isServerFailureStatus(429)).toBe(false);
    expect(isServerFailureStatus(200)).toBe(false);
  });
});
