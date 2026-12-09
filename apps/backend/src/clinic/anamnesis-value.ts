/**
 * Fase 14 — valores de resposta da anamnese (domínio puro, sem I/O).
 *
 * A resposta é guardada em `anamnesis_answers.value` como JSON, no formato do
 * tipo da pergunta, junto com um snapshot do enunciado e do tipo: editar o
 * modelo depois não reescreve o que a cliente respondeu.
 */

export const QUESTION_KINDS = [
  'text',
  'long_text',
  'boolean',
  'single_choice',
  'multi_choice',
  'number',
  'date',
] as const;

export type QuestionKind = (typeof QUESTION_KINDS)[number];

export const CHOICE_KINDS: readonly QuestionKind[] = [
  'single_choice',
  'multi_choice',
];

export function isQuestionKind(v: string): v is QuestionKind {
  return (QUESTION_KINDS as readonly string[]).includes(v);
}

export function isChoiceKind(kind: QuestionKind): boolean {
  return CHOICE_KINDS.includes(kind);
}

export interface AnswerInput {
  textValue?: string | null;
  booleanValue?: boolean | null;
  numberValue?: number | null;
  dateValue?: string | null;
  optionValues?: string[] | null;
}

/** Valor decodificado, pronto para o GraphQL. */
export interface AnswerValue {
  textValue: string | null;
  booleanValue: boolean | null;
  numberValue: number | null;
  dateValue: string | null;
  optionValues: string[];
}

export const EMPTY_VALUE: AnswerValue = {
  textValue: null,
  booleanValue: null,
  numberValue: null,
  dateValue: null,
  optionValues: [],
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(v: string): boolean {
  if (!ISO_DATE.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export type EncodeResult =
  | { ok: true; value: unknown; empty: boolean }
  | { ok: false; code: string; message: string };

/**
 * Converte o input do GraphQL no JSON gravado, conforme o tipo da pergunta.
 * `empty` indica resposta em branco (usado para cobrar as obrigatórias).
 */
export function encodeAnswer(
  kind: QuestionKind,
  input: AnswerInput,
  options: readonly string[] = [],
): EncodeResult {
  switch (kind) {
    case 'text':
    case 'long_text': {
      const text = (input.textValue ?? '').trim();
      const max = kind === 'text' ? 500 : 5000;
      if (text.length > max) {
        return {
          ok: false,
          code: 'ANSWER_TOO_LONG',
          message: `A resposta passa de ${max} caracteres.`,
        };
      }
      return { ok: true, value: text, empty: text.length === 0 };
    }
    case 'boolean': {
      const b = input.booleanValue;
      if (b == null) return { ok: true, value: null, empty: true };
      return { ok: true, value: b, empty: false };
    }
    case 'number': {
      const n = input.numberValue;
      if (n == null) return { ok: true, value: null, empty: true };
      if (!Number.isFinite(n)) {
        return {
          ok: false,
          code: 'INVALID_NUMBER',
          message: 'Informe um número válido.',
        };
      }
      return { ok: true, value: n, empty: false };
    }
    case 'date': {
      const d = (input.dateValue ?? '').trim();
      if (d.length === 0) return { ok: true, value: null, empty: true };
      if (!isIsoDate(d)) {
        return {
          ok: false,
          code: 'INVALID_DATE',
          message: 'Informe uma data válida.',
        };
      }
      return { ok: true, value: d, empty: false };
    }
    case 'single_choice':
    case 'multi_choice': {
      const picked = (input.optionValues ?? []).map((o) => o.trim()).filter(Boolean);
      const unique = [...new Set(picked)];
      const invalid = unique.find((o) => !options.includes(o));
      if (invalid !== undefined) {
        return {
          ok: false,
          code: 'INVALID_OPTION',
          message: `"${invalid}" não é uma das opções da pergunta.`,
        };
      }
      if (kind === 'single_choice' && unique.length > 1) {
        return {
          ok: false,
          code: 'SINGLE_CHOICE_ONLY',
          message: 'Esta pergunta aceita uma opção só.',
        };
      }
      return { ok: true, value: unique, empty: unique.length === 0 };
    }
  }
}

/** Lê o JSON gravado de volta nos campos do GraphQL. */
export function decodeAnswer(kind: string, raw: unknown): AnswerValue {
  if (kind === 'single_choice' || kind === 'multi_choice') {
    const list = Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
    return { ...EMPTY_VALUE, optionValues: list };
  }
  if (kind === 'boolean') {
    return {
      ...EMPTY_VALUE,
      booleanValue: typeof raw === 'boolean' ? raw : null,
    };
  }
  if (kind === 'number') {
    return { ...EMPTY_VALUE, numberValue: typeof raw === 'number' ? raw : null };
  }
  if (kind === 'date') {
    return {
      ...EMPTY_VALUE,
      dateValue: typeof raw === 'string' && isIsoDate(raw) ? raw : null,
    };
  }
  // text | long_text (e qualquer tipo desconhecido de um modelo antigo)
  return { ...EMPTY_VALUE, textValue: typeof raw === 'string' ? raw : null };
}

/** Resposta formatada para leitura em pt-BR; '—' quando em branco. */
export function displayAnswer(kind: string, value: AnswerValue): string {
  if (kind === 'boolean') {
    if (value.booleanValue == null) return '—';
    return value.booleanValue ? 'Sim' : 'Não';
  }
  if (kind === 'number') {
    if (value.numberValue == null) return '—';
    return String(value.numberValue).replace('.', ',');
  }
  if (kind === 'date') {
    if (value.dateValue == null) return '—';
    const [y, m, d] = value.dateValue.split('-');
    return `${d}/${m}/${y}`;
  }
  if (kind === 'single_choice' || kind === 'multi_choice') {
    return value.optionValues.length > 0 ? value.optionValues.join(', ') : '—';
  }
  const text = value.textValue ?? '';
  return text.trim().length > 0 ? text : '—';
}
