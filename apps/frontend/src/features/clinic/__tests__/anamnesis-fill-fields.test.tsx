import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AnamnesisFillFields } from '../components/AnamnesisFillFields';
import { emptyDraftAnswer } from '../lib/answer-draft';
import type { AnamnesisQuestion, QuestionKind } from '../api/clinic.api';

function q(
  id: string,
  kind: QuestionKind,
  label: string,
  extra: Partial<AnamnesisQuestion> = {},
): AnamnesisQuestion {
  return {
    id,
    label,
    helpText: null,
    kind,
    required: false,
    position: 0,
    options: [],
    ...extra,
  };
}

const QUESTIONS: AnamnesisQuestion[] = [
  q('q1', 'text', 'Queixa principal'),
  q('q2', 'long_text', 'Histórico'),
  q('q3', 'boolean', 'Tem alergia?'),
  q('q4', 'number', 'Peso'),
  q('q5', 'date', 'Último procedimento'),
  q('q6', 'single_choice', 'Exposição ao sol', { options: ['Nunca', 'Às vezes'] }),
  q('q7', 'multi_choice', 'Condições', { options: ['Diabetes', 'Nenhuma'] }),
];

/** Fase 14: o modelo é configurável — a ficha se monta a partir das perguntas. */
describe('14 — campos da ficha de anamnese', () => {
  it('monta um campo por pergunta do modelo', () => {
    render(
      <AnamnesisFillFields questions={QUESTIONS} answers={{}} onChange={vi.fn()} />,
    );
    for (const question of QUESTIONS) {
      expect(screen.getByText(question.label, { exact: false })).toBeTruthy();
    }
    // Múltipla escolha vira uma caixa por opção.
    expect(screen.getByLabelText('Diabetes')).toBeTruthy();
    expect(screen.getByLabelText('Nenhuma')).toBeTruthy();
  });

  it('marca a obrigatória para quem lê e para o leitor de tela', () => {
    render(
      <AnamnesisFillFields
        questions={[q('q1', 'text', 'Está grávida?', { required: true })]}
        answers={{}}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByText('(obrigatória)')).toBeTruthy();
  });

  it('digitar texto avisa com o valor novo da pergunta', async () => {
    const onChange = vi.fn();
    render(
      <AnamnesisFillFields
        questions={[q('q1', 'text', 'Queixa principal')]}
        answers={{ q1: emptyDraftAnswer() }}
        onChange={onChange}
      />,
    );
    await userEvent.type(screen.getByLabelText('Queixa principal'), 'A');
    expect(onChange).toHaveBeenCalledWith('q1', { ...emptyDraftAnswer(), textValue: 'A' });
  });

  it('sim/não mostra o estado em texto, não só no botão', () => {
    const { rerender } = render(
      <AnamnesisFillFields
        questions={[q('q3', 'boolean', 'Tem alergia?')]}
        answers={{ q3: emptyDraftAnswer() }}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByText('Sem resposta')).toBeTruthy();
    rerender(
      <AnamnesisFillFields
        questions={[q('q3', 'boolean', 'Tem alergia?')]}
        answers={{ q3: { ...emptyDraftAnswer(), booleanValue: true } }}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByText('Sim')).toBeTruthy();
  });

  it('mostra o erro do campo devolvido pelo backend', () => {
    render(
      <AnamnesisFillFields
        questions={[q('q1', 'text', 'Queixa principal')]}
        answers={{}}
        onChange={vi.fn()}
        errors={{ 'answers.0': 'Responda "Queixa principal".' }}
      />,
    );
    expect(screen.getByText('Responda "Queixa principal".')).toBeTruthy();
  });
});
