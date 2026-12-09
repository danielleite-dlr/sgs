import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { toast } from 'sonner';
import { ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { PageHeader } from '@/components/layout/PageHeader';
import { FIELD_LABEL_CLASS } from '@/lib/field-classes';
import { brDateToIso, isoToBrDate, maskDateBR } from '@/lib/date-br';
import { toDisplayName } from '@/lib/format-name';
import { MembersQuery } from '@/features/catalog/api/members.api';
import { useHasPermission } from '@/features/operations/operations-permissions';
import {
  ClinicalRecordsQuery,
  CreateClinicalRecordMutation,
  DeleteClinicalRecordMutation,
  UpdateClinicalRecordMutation,
  type ClinicalRecord,
  type ClinicalRecordPayload,
} from '../api/clinic.api';
import { ClientSearchSelect } from '../components/ClientSearchSelect';

const BLOCK_CLASS = 'rounded-lg border border-neutral-200 bg-white shadow-sm';
const FIELD_ERROR_CLASS = 'text-[12px] leading-4 font-semibold text-error-600';

interface FormState {
  id: string | null;
  clientId: string;
  clientName: string;
  professionalMemberId: string;
  performedAt: string;
  procedureName: string;
  notes: string;
}

const EMPTY: FormState = {
  id: null,
  clientId: '',
  clientName: '',
  professionalMemberId: '',
  performedAt: '',
  procedureName: '',
  notes: '',
};

function todayBr(): string {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${now.getFullYear()}`;
}

function fromRecord(r: ClinicalRecord): FormState {
  return {
    id: r.id,
    clientId: r.clientId,
    clientName: r.clientName,
    professionalMemberId: r.professionalMemberId ?? '',
    performedAt: isoToBrDate(r.performedAt.slice(0, 10)),
    procedureName: r.procedureName,
    notes: r.notes ?? '',
  };
}

/** Fase 14 — Prontuários da clínica: lista e registro de atendimento. */
export function ProntuariosPage() {
  const canWrite = useHasPermission('clinical.write');
  const [form, setForm] = useState<FormState | null>(null);
  const [fieldError, setFieldError] = useState<Record<string, string>>({});
  const [toDelete, setToDelete] = useState<ClinicalRecord | null>(null);

  const { data, loading, refetch } = useQuery<{ clinicalRecords: ClinicalRecord[] }>(
    ClinicalRecordsQuery,
    { variables: { limit: 100, offset: 0 }, fetchPolicy: 'cache-and-network' },
  );
  const { data: membersData } = useQuery<{
    members: Array<{ id: string; displayName: string; isProfessional: boolean }>;
  }>(MembersQuery);

  const professionals = useMemo(
    () =>
      (membersData?.members ?? [])
        .filter((m) => m.isProfessional)
        .map((m) => ({ value: m.id, label: toDisplayName(m.displayName) })),
    [membersData],
  );

  const [create, { loading: creating }] = useMutation<{
    createClinicalRecord: ClinicalRecordPayload;
  }>(CreateClinicalRecordMutation);
  const [update, { loading: updating }] = useMutation<{
    updateClinicalRecord: ClinicalRecordPayload;
  }>(UpdateClinicalRecordMutation);
  const [remove, { loading: removing }] = useMutation<{
    deleteClinicalRecord: ClinicalRecordPayload;
  }>(DeleteClinicalRecordMutation);

  const records = data?.clinicalRecords ?? [];
  const saving = creating || updating;

  const openNew = () => {
    setFieldError({});
    setForm({ ...EMPTY, performedAt: todayBr() });
  };

  const openEdit = (r: ClinicalRecord) => {
    setFieldError({});
    setForm(fromRecord(r));
  };

  const applyErrors = (errors: ClinicalRecordPayload['errors']): boolean => {
    if (errors.length === 0) return false;
    const map: Record<string, string> = {};
    for (const e of errors) {
      if (e.field) map[e.field] = e.message;
      else toast.error(e.message);
    }
    setFieldError(map);
    return true;
  };

  const save = async () => {
    if (!form) return;
    setFieldError({});
    if (!form.clientId) {
      setFieldError({ clientId: 'Selecione a cliente.' });
      return;
    }
    const iso = brDateToIso(form.performedAt);
    if (iso == null) {
      setFieldError({ performedAt: 'Informe uma data válida.' });
      return;
    }
    const input = {
      clientId: form.clientId,
      professionalMemberId: form.professionalMemberId || null,
      performedAt: `${iso}T12:00:00.000Z`,
      procedureName: form.procedureName,
      notes: form.notes || null,
    };
    if (form.id) {
      const res = await update({ variables: { id: form.id, input } });
      const payload = res.data?.updateClinicalRecord;
      if (!payload || applyErrors(payload.errors ?? [])) return;
      toast.success('Prontuário atualizado.');
    } else {
      const res = await create({ variables: { input } });
      const payload = res.data?.createClinicalRecord;
      if (!payload || applyErrors(payload.errors ?? [])) return;
      toast.success('Prontuário registrado.');
    }
    setForm(null);
    await refetch();
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    const res = await remove({ variables: { id: toDelete.id } });
    const errors = res.data?.deleteClinicalRecord.errors ?? [];
    if (errors.length > 0) {
      toast.error(errors[0].message);
    } else {
      toast.success('Registro removido do prontuário.');
    }
    setToDelete(null);
    await refetch();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prontuários"
        description="Histórico clínico das clientes: procedimento, profissional e evolução."
        cta={
          canWrite ? (
            <Button onClick={openNew} data-testid="prontuario-novo">
              <Plus className="mr-2 size-4" aria-hidden />
              Novo registro
            </Button>
          ) : undefined
        }
      />

      <div className={BLOCK_CLASS}>
        {loading && records.length === 0 ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-2/3" />
          </div>
        ) : records.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center">
            <ClipboardList className="size-8 text-neutral-400" aria-hidden />
            <p className="text-body text-neutral-700">
              Nenhum registro de prontuário ainda.
            </p>
            {canWrite ? (
              <Button variant="outline" onClick={openNew}>
                Registrar o primeiro atendimento
              </Button>
            ) : null}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Procedimento</TableHead>
                <TableHead>Profissional</TableHead>
                <TableHead className="w-[100px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((r) => (
                <TableRow key={r.id} data-testid={`prontuario-${r.id}`}>
                  <TableCell>{isoToBrDate(r.performedAt.slice(0, 10))}</TableCell>
                  <TableCell>{toDisplayName(r.clientName)}</TableCell>
                  <TableCell>
                    <span className="font-medium">{r.procedureName}</span>
                    {r.notes ? (
                      <span className="block truncate text-caption text-neutral-500">
                        {r.notes}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {r.professionalName ? toDisplayName(r.professionalName) : '—'}
                  </TableCell>
                  <TableCell>
                    {canWrite ? (
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Editar registro de ${toDisplayName(r.clientName)}`}
                          onClick={() => openEdit(r)}
                        >
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Excluir registro de ${toDisplayName(r.clientName)}`}
                          onClick={() => setToDelete(r)}
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </div>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={form != null} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {form?.id ? 'Editar registro' : 'Novo registro de prontuário'}
            </DialogTitle>
          </DialogHeader>
          {form ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <Label className={FIELD_LABEL_CLASS} htmlFor="pront-cliente">
                  Cliente
                </Label>
                <ClientSearchSelect
                  id="pront-cliente"
                  value={form.clientId}
                  onChange={(clientId) => setForm({ ...form, clientId })}
                  fallback={
                    form.clientId && form.clientName
                      ? { id: form.clientId, name: form.clientName }
                      : null
                  }
                />
                {fieldError.clientId ? (
                  <p className={FIELD_ERROR_CLASS}>{fieldError.clientId}</p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className={FIELD_LABEL_CLASS} htmlFor="pront-data">
                    Data do atendimento
                  </Label>
                  <Input
                    id="pront-data"
                    inputMode="numeric"
                    placeholder="dd/mm/aaaa"
                    value={form.performedAt}
                    onChange={(e) =>
                      setForm({ ...form, performedAt: maskDateBR(e.target.value) })
                    }
                  />
                  {fieldError.performedAt ? (
                    <p className={FIELD_ERROR_CLASS}>{fieldError.performedAt}</p>
                  ) : null}
                </div>
                <div className="space-y-1">
                  <Label className={FIELD_LABEL_CLASS} htmlFor="pront-prof">
                    Profissional
                  </Label>
                  <SearchableSelect
                    id="pront-prof"
                    testId="prontuario-profissional"
                    value={form.professionalMemberId}
                    options={professionals}
                    onChange={(professionalMemberId) =>
                      setForm({ ...form, professionalMemberId })
                    }
                    placeholder="Sem profissional"
                    searchPlaceholder="Buscar profissional…"
                    emptyText="Nenhuma profissional."
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className={FIELD_LABEL_CLASS} htmlFor="pront-proc">
                  Procedimento
                </Label>
                <Input
                  id="pront-proc"
                  value={form.procedureName}
                  maxLength={160}
                  onChange={(e) => setForm({ ...form, procedureName: e.target.value })}
                />
                {fieldError.procedureName ? (
                  <p className={FIELD_ERROR_CLASS}>{fieldError.procedureName}</p>
                ) : null}
              </div>

              <div className="space-y-1">
                <Label className={FIELD_LABEL_CLASS} htmlFor="pront-notas">
                  Evolução e observações
                </Label>
                <Textarea
                  id="pront-notas"
                  rows={6}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
                {fieldError.notes ? (
                  <p className={FIELD_ERROR_CLASS}>{fieldError.notes}</p>
                ) : null}
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>
              Cancelar
            </Button>
            <Button onClick={save} disabled={saving} data-testid="prontuario-salvar">
              {saving ? 'Salvando…' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={toDelete != null} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir este registro?</AlertDialogTitle>
            <AlertDialogDescription>
              O registro sai da lista do prontuário. Esta ação não pode ser desfeita
              pela tela.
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
