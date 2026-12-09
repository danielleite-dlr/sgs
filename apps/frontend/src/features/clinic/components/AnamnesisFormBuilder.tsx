import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { AccessSwitch } from '@/features/access/components/AccessSwitch';
import { FIELD_LABEL_CLASS } from '@/lib/field-classes';
import {
  QUESTION_KINDS,
  QUESTION_KIND_LABEL,
  isChoiceKind,
  type QuestionKind,
} from '../api/clinic.api';
import { newDraftQuestion, type DraftQuestion } from '../lib/form-draft';

const KIND_OPTIONS = QUESTION_KINDS.map((k) => ({
  value: k,
  label: QUESTION_KIND_LABEL[k],
}));

const FIELD_ERROR_CLASS = 'text-[12px] leading-4 font-semibold text-error-600';

interface Props {
  questions: DraftQuestion[];
  onChange: (next: DraftQuestion[]) => void;
  errors?: Record<string, string>;
}

/** Editor das perguntas de um modelo de anamnese. */
export function AnamnesisFormBuilder({ questions, onChange, errors = {} }: Props) {
  const patch = (i: number, next: Partial<DraftQuestion>) => {
    onChange(questions.map((q, idx) => (idx === i ? { ...q, ...next } : q)));
  };

  const move = (i: number, delta: number) => {
    const target = i + delta;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    [next[i], next[target]] = [next[target], next[i]];
    onChange(next);
  };

  const removeAt = (i: number) => onChange(questions.filter((_, idx) => idx !== i));

  return (
    <div className="space-y-3">
      {questions.map((q, i) => (
        <div
          key={q.key}
          className="space-y-3 rounded-lg border border-neutral-200 p-3"
          data-testid={`pergunta-${i}`}
        >
          <div className="flex items-start gap-2">
            <span className="mt-2 w-6 shrink-0 text-caption text-neutral-500">
              {i + 1}.
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <Label className={FIELD_LABEL_CLASS} htmlFor={`pergunta-label-${i}`}>
                Pergunta
              </Label>
              <Input
                id={`pergunta-label-${i}`}
                value={q.label}
                maxLength={300}
                onChange={(e) => patch(i, { label: e.target.value })}
              />
              {errors[`questions.${i}.label`] ? (
                <p className={FIELD_ERROR_CLASS}>{errors[`questions.${i}.label`]}</p>
              ) : null}
            </div>
            <div className="flex shrink-0 gap-1 pt-5">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Mover pergunta ${i + 1} para cima`}
                disabled={i === 0}
                onClick={() => move(i, -1)}
              >
                <ArrowUp className="size-4" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Mover pergunta ${i + 1} para baixo`}
                disabled={i === questions.length - 1}
                onClick={() => move(i, 1)}
              >
                <ArrowDown className="size-4" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remover pergunta ${i + 1}`}
                onClick={() => removeAt(i)}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>
          </div>

          <div className="grid gap-3 pl-8 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className={FIELD_LABEL_CLASS} htmlFor={`pergunta-tipo-${i}`}>
                Tipo de resposta
              </Label>
              <SearchableSelect
                id={`pergunta-tipo-${i}`}
                testId={`pergunta-tipo-${i}`}
                value={q.kind}
                options={KIND_OPTIONS}
                onChange={(kind) =>
                  patch(i, {
                    kind: kind as QuestionKind,
                    options: isChoiceKind(kind as QuestionKind)
                      ? q.options.length > 0
                        ? q.options
                        : ['', '']
                      : [],
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className={FIELD_LABEL_CLASS} htmlFor={`pergunta-ajuda-${i}`}>
                Texto de ajuda (opcional)
              </Label>
              <Input
                id={`pergunta-ajuda-${i}`}
                value={q.helpText}
                maxLength={300}
                onChange={(e) => patch(i, { helpText: e.target.value })}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pl-8">
            <AccessSwitch
              checked={q.required}
              onChange={(required) => patch(i, { required })}
              label={`Pergunta ${i + 1} obrigatória`}
              testId={`pergunta-obrigatoria-${i}`}
            />
            <span className="text-body text-neutral-700">Resposta obrigatória</span>
          </div>

          {isChoiceKind(q.kind) ? (
            <div className="space-y-2 pl-8">
              <Label className={FIELD_LABEL_CLASS}>Opções</Label>
              {q.options.map((opt, oi) => (
                <div key={oi} className="flex items-center gap-2">
                  <Input
                    aria-label={`Opção ${oi + 1} da pergunta ${i + 1}`}
                    value={opt}
                    maxLength={120}
                    onChange={(e) =>
                      patch(i, {
                        options: q.options.map((o, idx) =>
                          idx === oi ? e.target.value : o,
                        ),
                      })
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remover opção ${oi + 1} da pergunta ${i + 1}`}
                    onClick={() =>
                      patch(i, { options: q.options.filter((_, idx) => idx !== oi) })
                    }
                  >
                    <X className="size-4" aria-hidden />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => patch(i, { options: [...q.options, ''] })}
              >
                <Plus className="mr-2 size-4" aria-hidden />
                Adicionar opção
              </Button>
              {errors[`questions.${i}.options`] ? (
                <p className={FIELD_ERROR_CLASS}>{errors[`questions.${i}.options`]}</p>
              ) : null}
            </div>
          ) : null}
        </div>
      ))}

      <Button
        type="button"
        variant="outline"
        onClick={() => onChange([...questions, newDraftQuestion()])}
        data-testid="pergunta-adicionar"
      >
        <Plus className="mr-2 size-4" aria-hidden />
        Adicionar pergunta
      </Button>
      {errors.questions ? <p className={FIELD_ERROR_CLASS}>{errors.questions}</p> : null}
    </div>
  );
}
