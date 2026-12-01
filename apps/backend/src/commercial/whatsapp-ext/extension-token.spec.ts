import { hashExtensionToken, newExtensionToken, parseExtensionToken, tokenFromHeaders } from './extension-token';

const ORG = '0192f3a4-5b6c-7d8e-9f01-23456789abcd';

describe('extension-token', () => {
  it('gera token com a org e devolve hash e prefixo', () => {
    const t = newExtensionToken(ORG);
    expect(t.token).toMatch(/^sgsx_0192f3a45b6c7d8e9f0123456789abcd_[A-Za-z0-9_-]{43}$/);
    expect(t.hash).toBe(hashExtensionToken(t.token));
    expect(t.hash).toHaveLength(64);
    expect(t.token).toContain(t.prefix);
  });

  it('dois tokens nunca se repetem', () => {
    expect(newExtensionToken(ORG).token).not.toBe(newExtensionToken(ORG).token);
  });

  it('parse recupera a org com hífens e o mesmo hash', () => {
    const t = newExtensionToken(ORG);
    expect(parseExtensionToken(`  ${t.token} `)).toEqual({ orgId: ORG, hash: t.hash });
  });

  it.each([undefined, '', 'abc', 'sgsx_123_abc', `sgsx_${'g'.repeat(32)}_${'a'.repeat(43)}`])(
    'formato inválido vira null (%p)',
    (raw) => expect(parseExtensionToken(raw)).toBeNull(),
  );

  it('lê Bearer ou x-sgs-token', () => {
    expect(tokenFromHeaders({ authorization: 'Bearer abc' })).toBe('abc');
    expect(tokenFromHeaders({ 'x-sgs-token': 'xyz' })).toBe('xyz');
    expect(tokenFromHeaders({ authorization: 'Basic zzz' })).toBeNull();
  });
});
