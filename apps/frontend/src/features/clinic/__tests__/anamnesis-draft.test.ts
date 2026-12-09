import { describe, expect, it } from 'vitest';
import { brDateToIso } from '@/lib/date-br';
import { emptyDraftAnswer, toAnswerInput } from '../lib/answer-draft';
import { newDraftQuestion } from '../lib/form-draft';
import type { AnamnesisQuestion, QuestionKind } from '../api/clinic.api';

function question(kind: QuestionKind, options: string[] = []): AnamnesisQuestion {
  return {
    id: 'q1',
    label: 'Pergunta',
    helpText: null,
    kind,
    required: false,
    position: 0,
    options,
  };
}

describe('14 — rascunho da ficha de anamnese', () => {
  it('pergunta nova começa em texto curto, sem opções e não obrigatória', () => {
    const q = newDraftQuestion();
    expect(q.id).toBeNull();
    expect(q.kind).toBe('text');
    expect(q.required).toBe(false);
    expect(q.options).toEqual([]);
    expect(newDraftQuestion().key).not.toBe(q.key);
  });

  it('texto vai como está', () => {
    const a = { ...emptyDraftAnswer(), textValue: 'Sem alergias' };
    expect(toAnswerInput(question('text'), a, brDateToIso)).toEqual({
      questionId: 'q1',
      textValue: 'Sem alergias',
    });
  });

  it('sim/não manda null quando ninguém respondeu', () => {
    expect(toAnswerInput(question('boolean'), emptyDraftAnswer(), brDateToIso)).toEqual({
      questionId: 'q1',
      booleanValue: null,
    });
    expect(
      toAnswerInput(
        question('boolean'),
        { ...emptyDraftAnswer(), booleanValue: false },
        brDateToIso,
      ),
    ).toEqual({ questionId: 'q1', booleanValue: false });
  });

  it('número aceita vírgula decimal e vazio', () => {
    expect(
      toAnswerInput(question('number'), { ...emptyDraftAnswer(), numberValue: '2,5' }, brDateToIso),
    ).toEqual({ questionId: 'q1', numberValue: 2.5 });
    expect(
      toAnswerInput(question('number'), { ...emptyDraftAnswer(), numberValue: '  ' }, brDateToIso),
    ).toEqual({ questionId: 'q1', numberValue: null });
  });

  it('data vira ISO; incompleta segue para o backend recusar no campo', () => {
    expect(
      toAnswerInput(question('date'), { ...emptyDraftAnswer(), dateValue: '10/03/2026' }, brDateToIso),
    ).toEqual({ questionId: 'q1', dateValue: '2026-03-10' });
    expect(
      toAnswerInput(question('date'), { ...emptyDraftAnswer(), dateValue: '10/03' }, brDateToIso),
    ).toEqual({ questionId: 'q1', dateValue: '10/03' });
    expect(
      toAnswerInput(question('date'), emptyDraftAnswer(), brDateToIso),
    ).toEqual({ questionId: 'q1', dateValue: null });
  });

  it('escolhas vão como lista', () => {
    const a = { ...emptyDraftAnswer(), optionValues: ['Diabetes', 'Nenhuma'] };
    expect(
      toAnswerInput(question('multi_choice', ['Diabetes', 'Nenhuma']), a, brDateToIso),
    ).toEqual({ questionId: 'q1', optionValues: ['Diabetes', 'Nenhuma'] });
  });
});
