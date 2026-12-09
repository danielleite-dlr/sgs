/** Fase 14 — rascunho de respostas de uma ficha de anamnese (sem React). */
import type { AnamnesisQuestion } from '../api/clinic.api';

/** Resposta em edição: um valor por pergunta, pela chave do id da pergunta. */
export interface DraftAnswer {
  textValue: string;
  /** null = ainda sem resposta (deixa a obrigatória pendente). */
  booleanValue: boolean | null;
  numberValue: string;
  /** dd/mm/aaaa enquanto digita. */
  dateValue: string;
  optionValues: string[];
}

export function emptyDraftAnswer(): DraftAnswer {
  return {
    textValue: '',
    booleanValue: null,
    numberValue: '',
    dateValue: '',
    optionValues: [],
  };
}

/** Converte o rascunho da tela no input da mutation. */
export function toAnswerInput(
  question: AnamnesisQuestion,
  a: DraftAnswer,
  isoFromBr: (br: string) => string | null,
) {
  switch (question.kind) {
    case 'text':
    case 'long_text':
      return { questionId: question.id, textValue: a.textValue };
    case 'boolean':
      return { questionId: question.id, booleanValue: a.booleanValue };
    case 'number': {
      const raw = a.numberValue.trim().replace(',', '.');
      if (raw === '') return { questionId: question.id, numberValue: null };
      const n = Number(raw);
      return {
        questionId: question.id,
        numberValue: Number.isFinite(n) ? n : Number.NaN,
      };
    }
    case 'date': {
      const br = a.dateValue.trim();
      if (br === '') return { questionId: question.id, dateValue: null };
      // Data incompleta vai como está: o backend devolve INVALID_DATE no campo.
      return { questionId: question.id, dateValue: isoFromBr(br) ?? br };
    }
    case 'single_choice':
    case 'multi_choice':
      return { questionId: question.id, optionValues: a.optionValues };
  }
}
