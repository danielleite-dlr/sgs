import {
  MESSAGE_MAX,
  cleanText,
  normalizeEmail,
  redactVariables,
  truncate,
} from './platform-log.redact';

describe('truncate', () => {
  it('deixa texto curto como está e corta o longo dizendo quanto sobrou', () => {
    expect(truncate('curto', 10)).toBe('curto');
    expect(truncate('a'.repeat(12), 10)).toBe(`${'a'.repeat(10)}… (+2 caracteres)`);
  });
});

describe('cleanText', () => {
  it('tira quebra de linha e caractere de controle (log de uma linha)', () => {
    expect(cleanText('erro\n\tna tela', 100)).toBe('erro na tela');
  });

  it('devolve null para vazio, só espaço e não texto', () => {
    expect(cleanText('', 10)).toBeNull();
    expect(cleanText('   ', 10)).toBeNull();
    expect(cleanText(42, 10)).toBeNull();
    expect(cleanText(null, 10)).toBeNull();
  });

  it('respeita o limite', () => {
    expect(cleanText('a'.repeat(MESSAGE_MAX + 50), MESSAGE_MAX)).toContain('(+50 caracteres)');
  });
});

describe('redactVariables', () => {
  it('guarda a chave e nunca o valor', () => {
    const out = redactVariables({ comandaId: 'uuid-real', durationMinutes: 40 });
    expect(out).toEqual({ comandaId: 'string', durationMinutes: 'number' });
  });

  it('marca segredo sem deixar rastro do valor', () => {
    const out = redactVariables({
      password: 'SenhaDaPessoa123',
      token: 'eyJhbGci',
      authorization: 'Bearer x',
      cpf: '123.456.789-00',
    });
    expect(out).toEqual({
      password: '[segredo]',
      token: '[segredo]',
      authorization: '[segredo]',
      cpf: '[segredo]',
    });
    expect(JSON.stringify(out)).not.toContain('SenhaDaPessoa123');
    expect(JSON.stringify(out)).not.toContain('123.456.789-00');
  });

  it('em objeto aninhado guarda só os nomes dos campos, sem os valores', () => {
    const out = redactVariables({
      input: { clientId: 'uuid', fullName: 'Ana Paula', password: 'x' },
      items: [1, 2, 3],
    });
    expect(out).toEqual({ input: 'objeto{clientId, fullName}', items: 'lista(3)' });
    expect(JSON.stringify(out)).not.toContain('Ana Paula');
  });

  it('não inventa linha para entrada vazia ou inválida', () => {
    expect(redactVariables(null)).toBeNull();
    expect(redactVariables({})).toBeNull();
    expect(redactVariables('texto')).toBeNull();
  });

  it('distingue campo ausente de campo nulo', () => {
    expect(redactVariables({ a: null, b: undefined })).toEqual({ a: 'vazio', b: 'vazio' });
  });
});

describe('normalizeEmail', () => {
  it('normaliza o que parece e-mail e recusa o resto', () => {
    expect(normalizeEmail('  Dono@Salao.COM ')).toBe('dono@salao.com');
    expect(normalizeEmail('sem arroba')).toBeNull();
    expect(normalizeEmail('a@b@c')).toBeNull();
    expect(normalizeEmail(123)).toBeNull();
  });
});
