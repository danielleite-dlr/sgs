import {
  decodeAnswer,
  displayAnswer,
  encodeAnswer,
  isIsoDate,
  isQuestionKind,
} from './anamnesis-value';

describe('14 — valores de resposta da anamnese', () => {
  it('reconhece os tipos de pergunta', () => {
    expect(isQuestionKind('long_text')).toBe(true);
    expect(isQuestionKind('multi_choice')).toBe(true);
    expect(isQuestionKind('foto')).toBe(false);
  });

  it('texto: apara, vazio conta como em branco', () => {
    expect(encodeAnswer('text', { textValue: '  Sim  ' })).toEqual({
      ok: true,
      value: 'Sim',
      empty: false,
    });
    expect(encodeAnswer('text', { textValue: '   ' })).toMatchObject({
      ok: true,
      empty: true,
    });
    expect(encodeAnswer('text', {})).toMatchObject({ ok: true, empty: true });
  });

  it('texto: recusa acima do limite do tipo', () => {
    expect(encodeAnswer('text', { textValue: 'a'.repeat(501) })).toMatchObject({
      ok: false,
      code: 'ANSWER_TOO_LONG',
    });
    expect(encodeAnswer('long_text', { textValue: 'a'.repeat(501) })).toMatchObject({
      ok: true,
    });
    expect(encodeAnswer('long_text', { textValue: 'a'.repeat(5001) })).toMatchObject({
      ok: false,
      code: 'ANSWER_TOO_LONG',
    });
  });

  it('booleano: false é resposta, null é branco', () => {
    expect(encodeAnswer('boolean', { booleanValue: false })).toEqual({
      ok: true,
      value: false,
      empty: false,
    });
    expect(encodeAnswer('boolean', { booleanValue: null })).toMatchObject({
      empty: true,
    });
  });

  it('número: zero é resposta, NaN é erro', () => {
    expect(encodeAnswer('number', { numberValue: 0 })).toEqual({
      ok: true,
      value: 0,
      empty: false,
    });
    expect(encodeAnswer('number', { numberValue: Number.NaN })).toMatchObject({
      ok: false,
      code: 'INVALID_NUMBER',
    });
  });

  it('data: só ISO existente', () => {
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2024-02-29')).toBe(true);
    expect(encodeAnswer('date', { dateValue: '2026-13-01' })).toMatchObject({
      ok: false,
      code: 'INVALID_DATE',
    });
    expect(encodeAnswer('date', { dateValue: '2026-03-10' })).toEqual({
      ok: true,
      value: '2026-03-10',
      empty: false,
    });
    expect(encodeAnswer('date', { dateValue: '' })).toMatchObject({ empty: true });
  });

  it('escolha: valida contra as opções, tira repetidas', () => {
    const opts = ['Diabetes', 'Hipertensão', 'Nenhuma'];
    expect(
      encodeAnswer('multi_choice', { optionValues: ['Diabetes', 'Diabetes'] }, opts),
    ).toEqual({ ok: true, value: ['Diabetes'], empty: false });
    expect(
      encodeAnswer('multi_choice', { optionValues: ['Gripe'] }, opts),
    ).toMatchObject({ ok: false, code: 'INVALID_OPTION' });
    expect(
      encodeAnswer('single_choice', { optionValues: ['Diabetes', 'Nenhuma'] }, opts),
    ).toMatchObject({ ok: false, code: 'SINGLE_CHOICE_ONLY' });
    expect(encodeAnswer('single_choice', { optionValues: [] }, opts)).toMatchObject({
      ok: true,
      empty: true,
    });
  });

  it('decodifica de volta pelo tipo gravado', () => {
    expect(decodeAnswer('boolean', true).booleanValue).toBe(true);
    expect(decodeAnswer('number', 2.5).numberValue).toBe(2.5);
    expect(decodeAnswer('date', '2026-03-10').dateValue).toBe('2026-03-10');
    expect(decodeAnswer('multi_choice', ['a', 1, 'b']).optionValues).toEqual(['a', 'b']);
    expect(decodeAnswer('text', 'oi').textValue).toBe('oi');
  });

  it('decodificar tipo trocado não explode: vira branco', () => {
    expect(decodeAnswer('number', 'dois').numberValue).toBeNull();
    expect(decodeAnswer('boolean', 'sim').booleanValue).toBeNull();
    expect(decodeAnswer('date', '10/03/2026').dateValue).toBeNull();
    expect(decodeAnswer('multi_choice', null).optionValues).toEqual([]);
  });

  it('exibe em pt-BR, com — para branco', () => {
    expect(displayAnswer('boolean', decodeAnswer('boolean', true))).toBe('Sim');
    expect(displayAnswer('boolean', decodeAnswer('boolean', false))).toBe('Não');
    expect(displayAnswer('boolean', decodeAnswer('boolean', null))).toBe('—');
    expect(displayAnswer('date', decodeAnswer('date', '2026-03-10'))).toBe('10/03/2026');
    expect(displayAnswer('number', decodeAnswer('number', 2.5))).toBe('2,5');
    expect(
      displayAnswer('multi_choice', decodeAnswer('multi_choice', ['a', 'b'])),
    ).toBe('a, b');
    expect(displayAnswer('text', decodeAnswer('text', '  '))).toBe('—');
  });
});
