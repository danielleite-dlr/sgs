import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { toast } from 'sonner';
import { FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PageHeader } from '@/components/layout/PageHeader';
import { FIELD_LABEL_CLASS } from '@/lib/field-classes';
import { brDateToIso, isoToBrDate, maskDateBR } from '@/lib/date-br';
import { toDisplayName } from '@/lib/format-name';
import { useHasPermission } from '@/features/operations/operations-permissions';
import {
  AnamnesisFormsQuery,
  AnamnesisResponsesQuery,
  CreateAnamnesisResponseMutation,
  DeleteAnamnesisResponseMutation,
  UpdateAnamnesisResponseMutation,
  type AnamnesisForm,
  type AnamnesisResponse,
  type AnamnesisResponsePayload,
} from '../api/clinic.api';
import { ClientSearchSelect } from '../components/ClientSearchSelect';
import { AnamnesisFillFields } from '../components/AnamnesisFillFields';
import {
  emptyDraftAnswer,
  toAnswerInput,
  type DraftAnswer,
} from '../lib/answer-draft';

const BLOCK_CLASS = 'rounded-lg border border-neutral-200 bg-white shadow-sm';
const FIELD_ERROR_CLASS = 'text-[12px] leading-4 font-semibold text-error-600';

interface Draft {
  id: string | null;
  formId: string;
  clientId: string;
  clientName: string;
  filledAt: string;
  answers: Record<string, DraftAnswer>;
}

function todayBr(): string {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${now.getFullYear()}`;
}

/** Ficha existente -> rascunho, para reabrir e corrigir. */
function toDraft(r: AnamnesisResponse): Draft {
  const answers: Record<string, DraftAnswer> = {};
  for (const a of r.answers) {
    if (!a.questionId) continue;
    answers[a.questionId] = {
      textValue: a.textValue ?? '',
      booleanValue: a.booleanValue,
      numberValue: a.numberValue == null ? '' : String(a.numberValue).replace('.', ','),
      dateValue: a.dateValue ? isoToBrDate(a.dateValue) : '',
      optionValues: [...a.optionValues],
    };
  }
  return {
    id: r.id,
    formId: r.formId ?? '',
    clientId: r.clientId,
    clientName: r.clientName,
    filledAt: isoToBrDate(r.filledAt.slice(0, 10)),
    answers,
  };
}

/** Fase 14 — fichas de anamnese preenchidas. */
export function AnamnesesPage() {
  const canWrite = useHasPermission('anamnesis.write');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [fieldError, setFieldError] = useState<Record<string, string>>({});
  const [toDelete, setToDelete] = useState<AnamnesisResponse | null>(null);
  const [viewing, setViewing] = useState<AnamnesisResponse | null>(null);

  const { data, loading, refetch } = useQuery<{
    anamnesisResponses: AnamnesisResponse[];
  }>(AnamnesisResponsesQuery, {
    variables: { limit: 100, offset: 0 },
    fetchPolicy: 'cache-and-network',
  });
  // includeInactive: a ficha antiga pode ser de um modelo já desativado, e sem
  // as perguntas dele a edição salvaria respostas vazias por cima.
  const { data: formsData } = useQuery<{ anamnesisForms: AnamnesisForm[] }>(
    AnamnesisFormsQuery,
    { variables: { includeInactive: true } },
  );

  const [create, { loading: creating }] = useMutation<{
    createAnamnesisResponse: AnamnesisResponsePayload;
  }>(CreateAnamnesisResponseMutation);
  const [update, { loading: updating }] = useMutation<{
    updateAnamnesisResponse: AnamnesisResponsePayload;
  }>(UpdateAnamnesisResponseMutation);
  const [remove, { loading: removing }] = useMutation<{
    deleteAnamnesisResponse: AnamnesisResponsePayload;
  }>(DeleteAnamnesisResponseMutation);

  const responses = data?.anamnesisResponses ?? [];
  const forms = useMemo(() => formsData?.anamnesisForms ?? [], [formsData]);
  /** Modelo inativo não entra em ficha nova, só segue legível na que já existe. */
  const activeForms = useMemo(() => forms.filter((f) => f.active), [forms]);
  const saving = creating || updating;
  const selectedForm = forms.find((f) => f.id === draft?.formId) ?? null;

  const formOptions = useMemo(() => {
    const list = activeForms.map((f) => ({ value: f.id, label: f.name }));
    if (selectedForm && !selectedForm.active) {
      list.unshift({ value: selectedForm.id, label: selectedForm.name + ' (inativo)' });
    }
    return list;
  }, [activeForms, selectedForm]);

  const openNew = () => {
    setFieldError({});
    setDraft({
      id: null,
      formId: activeForms.length === 1 ? activeForms[0].id : '',
      clientId: '',
      clientName: '',
      filledAt: todayBr(),
      answers: {},
    });
  };

  const applyErrors = (errors: AnamnesisResponsePayload['errors']): boolean => {
    if (errors.length === 0) return false;
    const map: Record<string, string> = {};
    for (const e of errors) {
      if (e.field) map[e.field] = e.message;
    }
    setFieldError(map);
    toast.error(errors[0].message);
    return true;
  };

  const save = async () => {
    if (!draft) return;
    setFieldError({});
    if (!draft.formId) {
      setFieldError({ formId: 'Selecione o modelo.' });
      return;
    }
    if (!draft.clientId) {
      setFieldError({ clientId: 'Selecione a cliente.' });
      return;
    }
    const iso = brDateToIso(draft.filledAt);
    if (iso == null) {
      setFieldError({ filledAt: 'Informe uma data válida.' });
      return;
    }
    if (!selectedForm) {
      toast.error('Modelo não carregado. Recarregue a página e tente de novo.');
      return;
    }
    const questions = selectedForm.questions;
    const input = {
      formId: draft.formId,
      clientId: draft.clientId,
      filledAt: `${iso}T12:00:00.000Z`,
      answers: questions.map((q) =>
        toAnswerInput(q, draft.answers[q.id] ?? emptyDraftAnswer(), brDateToIso),
      ),
    };
    if (draft.id) {
      const res = await update({ variables: { id: draft.id, input } });
      const payload = res.data?.updateAnamnesisResponse;
      if (!payload || applyErrors(payload.errors ?? [])) return;
      toast.success('Ficha atualizada.');
    } else {
      const res = await create({ variables: { input } });
      const payload = res.data?.createAnamnesisResponse;
      if (!payload || applyErrors(payload.errors ?? [])) return;
      toast.success('Ficha de anamnese salva.');
    }
    setDraft(null);
    await refetch();
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    const res = await remove({ variables: { id: toDelete.id } });
    const errors = res.data?.deleteAnamnesisResponse.errors ?? [];
    if (errors.length > 0) toast.error(errors[0].message);
    else toast.success('Ficha excluída.');
    setToDelete(null);
    await refetch();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fichas de anamnese"
        description="Avaliações preenchidas pelas clientes, por modelo e por data."
        cta={
          canWrite ? (
            <Button
              onClick={openNew}
              disabled={activeForms.length === 0}
              data-testid="ficha-nova"
            >
              <Plus className="mr-2 size-4" aria-hidden />
              Preencher ficha
            </Button>
          ) : undefined
        }
      />

      {activeForms.length === 0 && !loading ? (
        <div className={`${BLOCK_CLASS} p-4 text-body text-neutral-700`}>
          Nenhum modelo de anamnese ativo. Crie um modelo em{' '}
          <strong>Clínica › Modelos de anamnese</strong> para começar a preencher
          fichas.
        </div>
      ) : null}

      <div className={BLOCK_CLASS}>
        {loading && responses.length === 0 ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-2/3" />
          </div>
        ) : responses.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center">
            <FileText className="size-8 text-neutral-400" aria-hidden />
            <p className="text-body text-neutral-700">Nenhuma ficha preenchida ainda.</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Modelo</TableHead>
                <TableHead>Preenchida por</TableHead>
                <TableHead className="w-[140px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {responses.map((r) => (
                <TableRow key={r.id} data-testid={`ficha-${r.id}`}>
                  <TableCell>{isoToBrDate(r.filledAt.slice(0, 10))}</TableCell>
                  <TableCell>{toDisplayName(r.clientName)}</TableCell>
                  <TableCell>{r.formName}</TableCell>
                  <TableCell>
                    {r.filledByName ? toDisplayName(r.filledByName) : '—'}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="outline" size="sm" onClick={() => setViewing(r)}>
                        Ver
                      </Button>
                      {canWrite && r.formId ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Editar ficha de ${toDisplayName(r.clientName)}`}
                          onClick={() => {
                            setFieldError({});
                            setDraft(toDraft(r));
                          }}
                        >
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                      ) : null}
                      {canWrite ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Excluir ficha de ${toDisplayName(r.clientName)}`}
                          onClick={() => setToDelete(r)}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Preencher / corrigir */}
      <Dialog open={draft != null} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {draft?.id ? 'Editar ficha de anamnese' : 'Preencher ficha de anamnese'}
            </DialogTitle>
          </DialogHeader>
          {draft ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className={FIELD_LABEL_CLASS} htmlFor="ficha-modelo">
                    Modelo
                  </Label>
                  <SearchableSelect
                    id="ficha-modelo"
                    testId="ficha-modelo"
                    value={draft.formId}
                    options={formOptions}
                    onChange={(formId) => setDraft({ ...draft, formId, answers: {} })}
                    disabled={draft.id != null}
                    placeholder="Selecione o modelo…"
                  />
                  {fieldError.formId ? (
                    <p className={FIELD_ERROR_CLASS}>{fieldError.formId}</p>
                  ) : null}
                </div>
                <div className="space-y-1">
                  <Label className={FIELD_LABEL_CLASS} htmlFor="ficha-data">
                    Data
                  </Label>
                  <Input
                    id="ficha-data"
                    inputMode="numeric"
                    placeholder="dd/mm/aaaa"
                    value={draft.filledAt}
                    onChange={(e) =>
                      setDraft({ ...draft, filledAt: maskDateBR(e.target.value) })
                    }
                  />
                  {fieldError.filledAt ? (
                    <p className={FIELD_ERROR_CLASS}>{fieldError.filledAt}</p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1">
                <Label className={FIELD_LABEL_CLASS} htmlFor="ficha-cliente">
                  Cliente
                </Label>
                <ClientSearchSelect
                  id="ficha-cliente"
                  testId="ficha-cliente"
                  value={draft.clientId}
                  onChange={(clientId) => setDraft({ ...draft, clientId })}
                  fallback={
                    draft.clientId && draft.clientName
                      ? { id: draft.clientId, name: draft.clientName }
                      : null
                  }
                />
                {fieldError.clientId ? (
                  <p className={FIELD_ERROR_CLASS}>{fieldError.clientId}</p>
                ) : null}
              </div>

              {selectedForm ? (
                <AnamnesisFillFields
                  questions={selectedForm.questions}
                  answers={draft.answers}
                  onChange={(questionId, next) =>
                    setDraft({
                      ...draft,
                      answers: { ...draft.answers, [questionId]: next },
                    })
                  }
                  errors={fieldError}
                />
              ) : (
                <p className="text-body text-neutral-600">
                  Escolha um modelo para ver as perguntas.
                </p>
              )}
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>
              Cancelar
            </Button>
            <Button onClick={save} disabled={saving} data-testid="ficha-salvar">
              {saving ? 'Salvando…' : 'Salvar ficha'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Leitura */}
      <Dialog open={viewing != null} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewing?.formName}</DialogTitle>
          </DialogHeader>
          {viewing ? (
            <div className="space-y-4">
              <p className="text-caption text-neutral-600">
                {toDisplayName(viewing.clientName)} ·{' '}
                {isoToBrDate(viewing.filledAt.slice(0, 10))}
                {viewing.filledByName
                  ? ` · por ${toDisplayName(viewing.filledByName)}`
                  : ''}
              </p>
              <dl className="space-y-3">
                {viewing.answers.map((a) => (
                  <div key={a.id}>
                    <dt className={FIELD_LABEL_CLASS}>{a.label}</dt>
                    <dd className="whitespace-pre-wrap text-body text-neutral-800">
                      {a.display}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewing(null)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={toDelete != null} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir esta ficha?</AlertDialogTitle>
            <AlertDialogDescription>
              A ficha de anamnese sai do histórico da cliente. Esta ação não pode ser
              desfeita pela tela.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} disabled={removing}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
