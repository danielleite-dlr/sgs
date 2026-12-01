import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { ArrowDown, ArrowUp, Check, GripVertical, Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { CommercialStagesQuery } from '../api/leads.api';
import {
  CreateCommercialStageMutation,
  DeleteCommercialStageMutation,
  ReorderCommercialStagesMutation,
  UpdateCommercialStageMutation,
  type CommercialOkPayload,
  type CommercialStagePayload,
  type CommercialStagesPayload,
} from '../api/stages.api';
import type { CommercialStage } from '../api/deals.api';

const LABEL_CLASS = 'text-xs font-semibold text-neutral-700';
const SELECT_CLASS =
  'mt-xs w-full rounded-md border border-neutral-200 bg-white px-sm py-xs text-sm min-h-[44px]';
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

/** Paleta rápida (mesma ideia do Atimos: 18 cores + código livre). */
const STAGE_PALETTE = [
  '#64748b', '#6b7280', '#ef4444', '#f97316', '#f59e0b', '#eab308',
  '#84cc16', '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
  '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899',
];

function stageError(errors: { code: string; message: string }[], fallback: string): string {
  const e = errors[0];
  if (!e) return fallback;
  if (e.code === 'STAGE_LAST_OPEN') return 'Mantenha pelo menos uma etapa aberta.';
  return e.message || fallback;
}

function ColorPicker({
  idPrefix,
  label,
  value,
  onChange,
}: {
  idPrefix: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <span className={LABEL_CLASS}>Cor</span>
      <div role="radiogroup" aria-label={`Paleta de cores de ${label}`} className="mt-xs flex flex-wrap gap-xs">
        {STAGE_PALETTE.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={value.toLowerCase() === c}
            aria-label={c}
            onClick={() => onChange(c)}
            className={cn(
              'h-7 w-7 rounded-full border-2 transition-transform hover:scale-110',
              value.toLowerCase() === c ? 'border-neutral-900' : 'border-white shadow-sm',
            )}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
      <div className="mt-xs flex items-center gap-xs">
        <Label htmlFor={`${idPrefix}-hex`} className="text-xs text-neutral-600">
          Ou código:
        </Label>
        <input
          type="color"
          aria-label={`Cor da etapa ${label}`}
          className="h-9 w-9 shrink-0 cursor-pointer rounded-md border border-neutral-200"
          value={HEX_RE.test(value) ? value : '#000000'}
          onChange={(e) => onChange(e.target.value)}
        />
        <Input
          id={`${idPrefix}-hex`}
          aria-label={`Código da cor de ${label}`}
          className="h-9 w-28"
          value={value}
          maxLength={7}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  );
}

interface FormValues {
  name: string;
  color: string;
  sla: string;
}

/** Formulário inline de nome, cor e prazo (criação e edição). */
function StageForm({
  idPrefix,
  label,
  initial,
  showSla,
  busy,
  submitLabel,
  nameLabel,
  slaLabel,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  label: string;
  initial: FormValues;
  showSla: boolean;
  busy: boolean;
  submitLabel: string;
  nameLabel: string;
  slaLabel: string;
  onSubmit: (v: { name: string; color: string; slaDays: number | null }) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [color, setColor] = useState(initial.color);
  const [sla, setSla] = useState(initial.sla);
  const slaNum = sla.trim() === '' ? null : Number(sla);
  const valid =
    name.trim().length > 0 &&
    HEX_RE.test(color) &&
    (slaNum === null || (Number.isInteger(slaNum) && slaNum >= 0));
  const dirty = name !== initial.name || color !== initial.color || sla !== initial.sla;

  function submit() {
    if (!valid || busy) return;
    onSubmit({ name: name.trim(), color, slaDays: slaNum });
  }

  return (
    <form
      noValidate
      className="space-y-sm"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex flex-wrap items-end gap-sm">
        <div className="min-w-[200px] flex-1">
          <Label htmlFor={`${idPrefix}-name`} className={LABEL_CLASS}>
            {nameLabel}
          </Label>
          <Input
            id={`${idPrefix}-name`}
            className="mt-xs"
            autoFocus
            placeholder="Nome da etapa..."
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && onCancel) onCancel();
            }}
          />
        </div>
        {showSla && (
          <div className="w-40">
            <Label htmlFor={`${idPrefix}-sla`} className={LABEL_CLASS}>
              {slaLabel}
            </Label>
            <Input
              id={`${idPrefix}-sla`}
              className="mt-xs"
              inputMode="numeric"
              placeholder="Sem prazo"
              value={sla}
              onChange={(e) => setSla(e.target.value.replace(/\D/g, ''))}
            />
          </div>
        )}
        <div className="flex gap-xs">
          <Button
            type="submit"
            className="bg-success-600 text-white hover:bg-success-700"
            disabled={busy || !valid || (!dirty && !!onCancel)}
          >
            <Check className="mr-xs h-4 w-4" aria-hidden />
            {submitLabel}
          </Button>
          {onCancel && (
            <Button type="button" variant="outline" size="icon" aria-label="Cancelar" onClick={onCancel}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      <ColorPicker idPrefix={idPrefix} label={label} value={color} onChange={setColor} />
    </form>
  );
}

interface RowProps {
  stage: CommercialStage;
  index: number;
  openCount: number;
  busy: boolean;
  editing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onSave: (stage: CommercialStage, name: string, color: string, slaDays: number | null) => void;
  onMove: (index: number, delta: -1 | 1) => void;
  onDelete: (stage: CommercialStage) => void;
}

function StageRow({
  stage,
  index,
  openCount,
  busy,
  editing,
  onEdit,
  onCancelEdit,
  onSave,
  onMove,
  onDelete,
}: RowProps) {
  const system = stage.kind !== 'open';
  const drag = useDraggable({ id: stage.id, disabled: system || editing || busy });
  const drop = useDroppable({ id: stage.id, disabled: system });

  return (
    <li
      ref={drop.setNodeRef}
      data-testid={`stage-row-${stage.id}`}
      className={cn(
        'rounded-lg border bg-white px-sm py-xs',
        drop.isOver && !system ? 'border-primary-300 ring-2 ring-primary-200' : 'border-neutral-200',
        drag.isDragging && 'opacity-50',
      )}
    >
      <div className="flex flex-wrap items-center gap-xs">
        <span
          ref={drag.setNodeRef}
          {...(system ? {} : drag.listeners)}
          {...(system ? {} : drag.attributes)}
          aria-label={system ? undefined : `Arrastar ${stage.name}`}
          className={cn(
            'inline-flex h-9 w-7 items-center justify-center text-neutral-400',
            system ? 'opacity-30' : 'cursor-grab touch-none hover:text-neutral-700',
          )}
        >
          <GripVertical className="h-4 w-4" aria-hidden />
        </span>
        <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: stage.color }} />
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-neutral-900">{stage.name}</span>
        {system ? (
          <span
            className="inline-flex items-center gap-[2px] rounded-full bg-neutral-100 px-sm text-[11px] font-semibold text-neutral-600"
            title="Etapa padrão do funil: fica sempre no fim e não pode ser excluída."
          >
            <Lock className="h-3 w-3" aria-hidden />
            Etapa de sistema
          </span>
        ) : (
          <span className="rounded-full bg-neutral-100 px-sm text-[11px] text-neutral-600">
            {stage.slaDays == null ? 'Sem prazo' : `Prazo: ${stage.slaDays} dia(s)`}
          </span>
        )}
        {stage.openDeals > 0 && (
          <span className="text-[11px] text-neutral-500">{stage.openDeals} aberto(s)</span>
        )}
        {!system && (
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              aria-label={`Subir ${stage.name}`}
              disabled={busy || index === 0}
              onClick={() => onMove(index, -1)}
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              aria-label={`Descer ${stage.name}`}
              disabled={busy || index === openCount - 1}
              onClick={() => onMove(index, 1)}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
          </>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          aria-label={`Editar etapa ${stage.name}`}
          aria-expanded={editing}
          onClick={editing ? onCancelEdit : onEdit}
        >
          <Pencil className="h-4 w-4" />
        </Button>
        {!system && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 hover:text-error-700"
            disabled={busy}
            aria-label={`Excluir etapa ${stage.name}`}
            onClick={() => onDelete(stage)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>
      {editing && (
        <div className="border-t border-neutral-200 px-xs pb-xs pt-sm">
          <StageForm
            idPrefix={`st-${stage.id}`}
            label={stage.name}
            initial={{
              name: stage.name,
              color: stage.color,
              sla: stage.slaDays == null ? '' : String(stage.slaDays),
            }}
            showSla={!system}
            busy={busy}
            submitLabel="Salvar"
            nameLabel="Nome da etapa"
            slaLabel="Prazo (dias)"
            onSubmit={(v) => onSave(stage, v.name, v.color, system ? null : v.slaDays)}
            onCancel={onCancelEdit}
          />
        </div>
      )}
    </li>
  );
}

export function StagesSettingsTab() {
  const { data, loading } = useQuery<{ commercialStages: CommercialStage[] }>(
    CommercialStagesQuery,
  );
  const refetchQueries = [{ query: CommercialStagesQuery }];
  const [createStage, { loading: creating }] = useMutation<{
    createCommercialStage: CommercialStagePayload;
  }>(CreateCommercialStageMutation, { refetchQueries });
  const [updateStage, { loading: updating }] = useMutation<{
    updateCommercialStage: CommercialStagePayload;
  }>(UpdateCommercialStageMutation, { refetchQueries });
  const [reorderStages, { loading: reordering }] = useMutation<{
    reorderCommercialStages: CommercialStagesPayload;
  }>(ReorderCommercialStagesMutation, { refetchQueries });
  const [deleteStage, { loading: deleting }] = useMutation<{
    deleteCommercialStage: CommercialOkPayload;
  }>(DeleteCommercialStageMutation, { refetchQueries });
  const busy = creating || updating || reordering || deleting;

  const [creatingOpen, setCreatingOpen] = useState(false);
  const [createKey, setCreateKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState<CommercialStage | null>(null);
  const [moveTo, setMoveTo] = useState('');
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const stages = [...(data?.commercialStages ?? [])].sort((a, b) => a.position - b.position);
  const open = stages.filter((s) => s.kind === 'open');
  const closed = stages.filter((s) => s.kind !== 'open'); // Ganho e Perdido, sempre no fim

  async function run<T>(
    fn: () => Promise<{ data?: T | null }>,
    pick: (d: T) => { errors: { code: string; message: string }[] } | undefined,
    fallback: string,
    okMessage?: string,
  ): Promise<boolean> {
    setError('');
    try {
      const res = await fn();
      const p = res.data ? pick(res.data) : undefined;
      if (p?.errors.length) {
        const msg = stageError(p.errors, fallback);
        setError(msg);
        toast.error(msg);
        return false;
      }
      if (okMessage) toast.success(okMessage);
      return true;
    } catch {
      setError(fallback);
      toast.error(fallback);
      return false;
    }
  }

  async function create(v: { name: string; color: string; slaDays: number | null }) {
    const ok = await run(
      () => createStage({ variables: { input: v } }),
      (d) => d.createCommercialStage,
      'Não foi possível criar a etapa.',
      'Etapa criada.',
    );
    if (ok) {
      setCreatingOpen(false);
      setCreateKey((k) => k + 1);
    }
  }

  async function save(stage: CommercialStage, name: string, color: string, slaDays: number | null) {
    const ok = await run(
      () =>
        updateStage({
          variables: {
            id: stage.id,
            input: { name, color, slaDays: stage.kind === 'open' ? slaDays : stage.slaDays },
          },
        }),
      (d) => d.updateCommercialStage,
      'Não foi possível salvar a etapa.',
      'Etapa salva.',
    );
    if (ok) setEditingId(null);
  }

  function reorder(next: CommercialStage[]) {
    const ids = [...next, ...closed].map((s) => s.id);
    void run(
      () => reorderStages({ variables: { ids } }),
      (d) => d.reorderCommercialStages,
      'Não foi possível reordenar as etapas.',
    );
  }

  function move(index: number, delta: -1 | 1) {
    const next = [...open];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    reorder(next);
  }

  function onDragEnd(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = open.findIndex((s) => s.id === String(e.active.id));
    const to = open.findIndex((s) => s.id === String(e.over!.id));
    if (from < 0 || to < 0) return;
    const next = [...open];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    reorder(next);
  }

  function askDelete(stage: CommercialStage) {
    if (open.length <= 1) {
      const msg = 'Mantenha pelo menos uma etapa aberta.';
      setError(msg);
      toast.error(msg);
      return;
    }
    setToDelete(stage);
    setMoveTo(open.find((s) => s.id !== stage.id)?.id ?? '');
  }

  async function confirmDelete() {
    if (!toDelete) return;
    const ok = await run(
      () =>
        deleteStage({
          variables: { id: toDelete.id, moveToStageId: toDelete.openDeals > 0 ? moveTo : null },
        }),
      (d) => d.deleteCommercialStage,
      'Não foi possível excluir a etapa.',
      'Etapa excluída.',
    );
    if (ok) setToDelete(null);
  }

  if (loading && stages.length === 0) return <Skeleton className="mt-md h-48 w-full" />;

  const rowProps = (s: CommercialStage, i: number, openCount: number) => ({
    stage: s,
    index: i,
    openCount,
    busy,
    editing: editingId === s.id,
    onEdit: () => setEditingId(s.id),
    onCancelEdit: () => setEditingId(null),
    onSave: (st: CommercialStage, n: string, c: string, d: number | null) => void save(st, n, c, d),
    onMove: move,
    onDelete: askDelete,
  });

  return (
    <div className="mt-md space-y-md">
      <div className="flex flex-wrap items-start justify-between gap-sm">
        <div>
          <h2 className="font-serif text-lg font-semibold text-neutral-800">Funil de vendas</h2>
          <p className="text-sm text-neutral-600">
            Gerencie as etapas, cores e prazos do pipeline. Negócio parado além do prazo fica em
            alerta. Ganho e Perdido são etapas de sistema e ficam sempre no fim.
          </p>
        </div>
        <Button
          type="button"
          aria-expanded={creatingOpen}
          onClick={() => setCreatingOpen((o) => !o)}
        >
          <Plus className="mr-xs h-4 w-4" aria-hidden />
          Nova etapa
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-error-600">
          {error}
        </p>
      )}

      {creatingOpen && (
        <div className="rounded-lg border border-dashed border-primary-200 bg-primary-50 p-md">
          <StageForm
            key={createKey}
            idPrefix="new-stage"
            label="nova etapa"
            initial={{ name: '', color: '#3b82f6', sla: '' }}
            showSla
            busy={busy}
            submitLabel="Criar etapa"
            nameLabel="Nome da nova etapa"
            slaLabel="Prazo da nova etapa (dias)"
            onSubmit={(v) => void create(v)}
            onCancel={() => setCreatingOpen(false)}
          />
        </div>
      )}

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <ul className="space-y-xs">
          {open.map((s, i) => (
            <StageRow key={s.id} {...rowProps(s, i, open.length)} />
          ))}
          {closed.map((s, i) => (
            <StageRow key={s.id} {...rowProps(s, i, 0)} />
          ))}
        </ul>
      </DndContext>

      <Dialog open={toDelete !== null} onOpenChange={(o) => !o && setToDelete(null)}>
        <DialogContent className="max-w-md">
          {toDelete && (
            <>
              <DialogHeader>
                <DialogTitle>Excluir etapa {toDelete.name}</DialogTitle>
                <DialogDescription>
                  {toDelete.openDeals > 0
                    ? `Esta etapa tem ${toDelete.openDeals} negócio(s) aberto(s). Escolha para onde eles vão.`
                    : 'Esta etapa não tem negócios abertos.'}
                </DialogDescription>
              </DialogHeader>
              {toDelete.openDeals > 0 && (
                <div className="my-md">
                  <Label htmlFor="stage-move-to" className={LABEL_CLASS}>
                    Mover os negócios para
                  </Label>
                  <select
                    id="stage-move-to"
                    className={SELECT_CLASS}
                    value={moveTo}
                    onChange={(e) => setMoveTo(e.target.value)}
                  >
                    {open
                      .filter((s) => s.id !== toDelete.id)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setToDelete(null)}>
                  Cancelar
                </Button>
                <Button
                  type="button"
                  disabled={busy || (toDelete.openDeals > 0 && !moveTo)}
                  onClick={() => void confirmDelete()}
                >
                  Excluir etapa
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
