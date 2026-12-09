/** Fase 14 — rascunho das perguntas de um modelo de anamnese (sem React). */
import type { QuestionKind } from '../api/clinic.api';

export interface DraftQuestion {
  /** Presente = pergunta que já existe (mantém as fichas antigas ligadas). */
  id: string | null;
  /** Chave só do React, estável enquanto a pergunta está na tela. */
  key: string;
  label: string;
  helpText: string;
  kind: QuestionKind;
  required: boolean;
  options: string[];
}

export function newDraftQuestion(): DraftQuestion {
  return {
    id: null,
    key: `q-${Math.random().toString(36).slice(2, 10)}`,
    label: '',
    helpText: '',
    kind: 'text',
    required: false,
    options: [],
  };
}
