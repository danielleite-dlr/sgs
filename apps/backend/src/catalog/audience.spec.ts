import { AUDIENCES, normalizeAudience } from './audience';

describe('normalizeAudience (quick 261217-pub)', () => {
  it('aceita os três públicos', () => {
    for (const a of AUDIENCES) {
      expect(normalizeAudience(a)).toEqual({ ok: true, value: a });
    }
  });

  it('aceita maiúsculas e espaços', () => {
    expect(normalizeAudience(' Noiva ')).toEqual({ ok: true, value: 'noiva' });
    expect(normalizeAudience('SOCIAL')).toEqual({ ok: true, value: 'social' });
  });

  it('null, undefined e vazio viram "não definido"', () => {
    expect(normalizeAudience(null)).toEqual({ ok: true, value: null });
    expect(normalizeAudience(undefined)).toEqual({ ok: true, value: null });
    expect(normalizeAudience('   ')).toEqual({ ok: true, value: null });
  });

  it('valor fora da lista é recusado em pt-BR', () => {
    const r = normalizeAudience('madrinha');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toEqual({
        code: 'INVALID_AUDIENCE',
        message: 'Público inválido. Use noiva, debutante ou social.',
        field: 'audience',
      });
    }
  });
});
