import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { toast } from 'sonner';
import { ListChecks, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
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
import { Badge } from '@/components/ui/badge';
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
import { PageHeader } from '@/components/layout/PageHeader';
import { AccessSwitch } from '@/features/access/components/AccessSwitch';
import { FIELD_LABEL_CLASS } from '@/lib/field-classes';
import { useHasPermission } from '@/features/operations/operations-permissions';
import {
  AnamnesisFormsQuery,
  CreateAnamnesisFormMutation,
  CreateSuggestedAnamnesisFormMutation,
  DeleteAnamnesisFormMutation,
  UpdateAnamnesisFormMutation,
  isChoiceKind,
  type AnamnesisForm,
  type AnamnesisFormPayload,
  type QuestionKind,
} from '../api/clinic.api';
import { AnamnesisFormBuilder } from '../components/AnamnesisFormBuilder';
import { newDraftQuestion, type DraftQuestion } from '../lib/form-draft';

const BLOCK_CLASS = 'rounded-lg border border-neutral-200 bg-white shadow-sm';
const FIELD_ERROR_CLASS = 'text-[12px] leading-4 font-semibold text-error-600';

interface Draft {
  id: string | null;
  name: string;
  description: string;
  active: boolean;
  questions: DraftQuestion[];
}

function emptyDraft(): Draft {
  return {
    id: null,
    name: '',
    description: '',
    active: true,
    questions: [newDraftQuestion()],
  };
}

function toDraft(f: AnamnesisForm): Draft {
  return {
    id: f.id,
    name: f.name,
    description: f.description ?? '',
    active: f.active,
    questions: f.questions.map((q) => ({
      id: q.id,
      key: q.id,
      label: q.label,
      helpText: q.helpText ?? '',
      kind: q.kind as QuestionKind,
      required: q.required,
      options: [...q.options],
    })),
  };
}

/** Fase 14 — modelos de anamnese configuráveis pela clínica. */
export function AnamneseModelosPage() {
  const canManage = useHasPermission('anamnesis.manage');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [fieldError, setFieldError] = useState<Record<string, string>>({});
  const [toDelete, setToDelete] = useState<AnamnesisForm | null>(null);

  const { data, loading, refetch } = useQuery<{ anamnesisForms: AnamnesisForm[] }>(
    AnamnesisFormsQuery,
    { variables: { includeInactive: true }, fetchPolicy: 'cache-and-network' },
  );

  const [create, { loading: creating }] = useMutation<{
    createAnamnesisForm: AnamnesisFormPayload;
  }>(CreateAnamnesisFormMutation);
  const [update, { loading: updating }] = useMutation<{
    updateAnamnesisForm: AnamnesisFormPayload;
  }>(UpdateAnamnesisFormMutation);
  const [remove, { loading: removing }] = useMutation<{
    deleteAnamnesisForm: AnamnesisFormPayload;
  }>(DeleteAnamnesisFormMutation);
  const [suggest, { loading: suggesting }] = useMutation<{
    createSuggestedAnamnesisForm: AnamnesisFormPayload;
  }>(CreateSuggestedAnamnesisFormMutation);

  const forms = data?.anamnesisForms ?? [];
  const saving = creating || updating;

  const applyErrors = (errors: AnamnesisFormPayload['errors']): boolean => {
    if (errors.length === 0) return false;
    const map: Record<string, string> = {};
    for (const e of errors) {
      if (e.field) map[e.field] = e.message;
      else toast.error(e.message);
    }
    setFieldError(map);
    if (Object.keys(map).length > 0) toast.error(errors[0].message);
    return true;
  };

  const save = async () => {
    if (!draft) return;
    setFieldError({});
    const input = {
      name: draft.name,
      description: draft.description || null,
      active: draft.active,
      questions: draft.questions.map((q) => ({
        id: q.id,
        label: q.label,
        helpText: q.helpText || null,
        kind: q.kind,
        required: q.required,
        options: isChoiceKind(q.kind) ? q.options : null,
      })),
    };
    if (draft.id) {
      const res = await update({ variables: { id: draft.id, input } });
      const payload = res.data?.updateAnamnesisForm;
      if (!payload || applyErrors(payload.errors ?? [])) return;
      toast.success('Modelo atualizado.');
    } else {
      const res = await create({ variables: { input } });
      const payload = res.data?.createAnamnesisForm;
      if (!payload || applyErrors(payload.errors ?? [])) return;
      toast.success('Modelo criado.');
    }
    setDraft(null);
    await refetch();
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    const res = await remove({ variables: { id: toDelete.id } });
    const errors = res.data?.deleteAnamnesisForm.errors ?? [];
    if (errors.length > 0) toast.error(errors[0].message);
    else toast.success('Modelo excluído. As fichas já preenchidas continuam na cliente.');
    setToDelete(null);
    await refetch();
  };

  const createSuggested = async () => {
    const res = await suggest();
    const payload = res.data?.createSuggestedAnamnesisForm;
    const errors = payload?.errors ?? [];
    if (errors.length > 0) {
      toast.error(errors[0].message);
      return;
    }
    toast.success('Modelo sugerido criado. Edite como a clínica precisar.');
    await refetch();
    if (payload?.form) setDraft(toDraft(payload.form));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Modelos de anamnese"
        description="Monte as fichas de avaliação da clínica: perguntas, tipos de resposta e obrigatoriedade."
        cta={
          canManage ? (
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={createSuggested}
                disabled={suggesting}
                data-testid="modelo-sugerido"
              >
                <Sparkles className="mr-2 size-4" aria-hidden />
                Usar modelo sugerido
              </Button>
              <Button
                onClick={() => {
                  setFieldError({});
                  setDraft(emptyDraft());
                }}
                data-testid="modelo-novo"
              >
                <Plus className="mr-2 size-4" aria-hidden />
                Novo modelo
              </Button>
            </div>
          ) : undefined
        }
      />

      {loading && forms.length === 0 ? (
        <div className={`${BLOCK_CLASS} space-y-3 p-4`}>
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-2/3" />
        </div>
      ) : forms.length === 0 ? (
        <div className={`${BLOCK_CLASS} flex flex-col items-center gap-2 p-10 text-center`}>
          <ListChecks className="size-8 text-neutral-400" aria-hidden />
          <p className="text-body text-neutral-700">Nenhum modelo de anamnese ainda.</p>
          {canManage ? (
            <Button variant="outline" onClick={createSuggested} disabled={suggesting}>
              Começar pelo modelo sugerido
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {forms.map((f) => (
            <div
              key={f.id}
              className={`${BLOCK_CLASS} p-4`}
              data-testid={`modelo-${f.id}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{f.name}</p>
                  {f.description ? (
                    <p className="text-caption text-neutral-500">{f.description}</p>
                  ) : null}
                </div>
                {f.active ? null : <Badge variant="outline">Inativo</Badge>}
              </div>
              <p className="mt-3 text-caption text-neutral-600">
                {f.questionCount} {f.questionCount === 1 ? 'pergunta' : 'perguntas'} ·{' '}
                {f.responseCount} {f.responseCount === 1 ? 'ficha' : 'fichas'}{' '}
                preenchidas
              </p>
              {canManage ? (
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setFieldError({});
                      setDraft(toDraft(f));
                    }}
                  >
                    <Pencil className="mr-2 size-4" aria-hidden />
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setToDelete(f)}
                    aria-label={`Excluir modelo ${f.name}`}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <Dialog open={draft != null} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{draft?.id ? 'Editar modelo' : 'Novo modelo'}</DialogTitle>
          </DialogHeader>
          {draft ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <Label className={FIELD_LABEL_CLASS} htmlFor="modelo-nome">
                  Nome do modelo
                </Label>
                <Input
                  id="modelo-nome"
                  value={draft.name}
                  maxLength={120}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
                {fieldError.name ? (
                  <p className={FIELD_ERROR_CLASS}>{fieldError.name}</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label className={FIELD_LABEL_CLASS} htmlFor="modelo-desc">
                  Descrição (opcional)
                </Label>
                <Input
                  id="modelo-desc"
                  value={draft.description}
                  maxLength={300}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                />
                {fieldError.description ? (
                  <p className={FIELD_ERROR_CLASS}>{fieldError.description}</p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <AccessSwitch
                  checked={draft.active}
                  onChange={(active) => setDraft({ ...draft, active })}
                  label="Modelo ativo"
                  testId="modelo-ativo"
                />
                <span className="text-body text-neutral-700">
                  Ativo (aparece na hora de preencher a ficha)
                </span>
              </div>

              <div className="space-y-2">
                <h2 className="text-body font-semibold">Perguntas</h2>
                <AnamnesisFormBuilder
                  questions={draft.questions}
                  onChange={(questions) => setDraft({ ...draft, questions })}
                  errors={fieldError}
                />
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>
              Cancelar
            </Button>
            <Button onClick={save} disabled={saving} data-testid="modelo-salvar">
              {saving ? 'Salvando…' : 'Salvar modelo'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={toDelete != null} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir o modelo "{toDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              O modelo sai da lista e deixa de aparecer na hora de preencher. As fichas
              já respondidas continuam no prontuário das clientes.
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
