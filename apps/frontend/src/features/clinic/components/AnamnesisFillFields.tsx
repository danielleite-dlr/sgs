import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { AccessSwitch } from '@/features/access/components/AccessSwitch';
import { FIELD_LABEL_CLASS } from '@/lib/field-classes';
import { maskDateBR } from '@/lib/date-br';
import type { AnamnesisQuestion } from '../api/clinic.api';
import { emptyDraftAnswer, type DraftAnswer } from '../lib/answer-draft';

const FIELD_ERROR_CLASS = 'text-[12px] leading-4 font-semibold text-error-600';

interface Props {
  questions: AnamnesisQuestion[];
  answers: Record<string, DraftAnswer>;
  onChange: (questionId: string, next: DraftAnswer) => void;
  errors?: Record<string, string>;
}

/** Campos de preenchimento de uma ficha, montados a partir do modelo. */
export function AnamnesisFillFields({
  questions,
  answers,
  onChange,
  errors = {},
}: Props) {
  return (
    <div className="space-y-4">
      {questions.map((q, i) => {
        const a = answers[q.id] ?? emptyDraftAnswer();
        const fieldId = `resposta-${q.id}`;
        const error = errors[`answers.${i}`];
        return (
          <div key={q.id} className="space-y-1" data-testid={`resposta-${i}`}>
            <Label className={FIELD_LABEL_CLASS} htmlFor={fieldId}>
              {q.label}
              {q.required ? <span aria-hidden> *</span> : null}
              {q.required ? <span className="sr-only"> (obrigatória)</span> : null}
            </Label>
            {q.helpText ? (
              <p className="text-caption text-neutral-500">{q.helpText}</p>
            ) : null}

            {q.kind === 'long_text' ? (
              <Textarea
                id={fieldId}
                rows={4}
                value={a.textValue}
                onChange={(e) => onChange(q.id, { ...a, textValue: e.target.value })}
              />
            ) : null}

            {q.kind === 'text' ? (
              <Input
                id={fieldId}
                value={a.textValue}
                maxLength={500}
                onChange={(e) => onChange(q.id, { ...a, textValue: e.target.value })}
              />
            ) : null}

            {q.kind === 'number' ? (
              <Input
                id={fieldId}
                inputMode="decimal"
                value={a.numberValue}
                onChange={(e) =>
                  onChange(q.id, {
                    ...a,
                    numberValue: e.target.value.replace(/[^\d,.-]/g, ''),
                  })
                }
              />
            ) : null}

            {q.kind === 'date' ? (
              <Input
                id={fieldId}
                inputMode="numeric"
                placeholder="dd/mm/aaaa"
                value={a.dateValue}
                onChange={(e) =>
                  onChange(q.id, { ...a, dateValue: maskDateBR(e.target.value) })
                }
              />
            ) : null}

            {q.kind === 'boolean' ? (
              <div className="flex items-center gap-2">
                <AccessSwitch
                  checked={a.booleanValue === true}
                  onChange={(v) => onChange(q.id, { ...a, booleanValue: v })}
                  label={q.label}
                  testId={`resposta-sim-nao-${i}`}
                />
                <span className="text-body text-neutral-700">
                  {a.booleanValue == null
                    ? 'Sem resposta'
                    : a.booleanValue
                      ? 'Sim'
                      : 'Não'}
                </span>
              </div>
            ) : null}

            {q.kind === 'single_choice' ? (
              <SearchableSelect
                id={fieldId}
                testId={`resposta-escolha-${i}`}
                value={a.optionValues[0] ?? ''}
                options={q.options.map((o) => ({ value: o, label: o }))}
                onChange={(v) =>
                  onChange(q.id, { ...a, optionValues: v ? [v] : [] })
                }
                placeholder="Selecione…"
              />
            ) : null}

            {q.kind === 'multi_choice' ? (
              <div className="space-y-1">
                {q.options.map((o) => {
                  const checked = a.optionValues.includes(o);
                  const optId = `${fieldId}-${o.replace(/\W+/g, '-')}`;
                  return (
                    <div key={o} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={optId}
                        checked={checked}
                        onChange={(e) =>
                          onChange(q.id, {
                            ...a,
                            optionValues: e.target.checked
                              ? [...a.optionValues, o]
                              : a.optionValues.filter((x) => x !== o),
                          })
                        }
                      />
                      <Label htmlFor={optId}>{o}</Label>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {error ? <p className={FIELD_ERROR_CLASS}>{error}</p> : null}
          </div>
        );
      })}
    </div>
  );
}
