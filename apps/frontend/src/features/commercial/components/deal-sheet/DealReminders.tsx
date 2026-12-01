import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { AlertCircle, Bell, CheckCircle2, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  CompleteCommercialReminderMutation,
  CreateCommercialReminderMutation,
  UpdateCommercialReminderMutation,
  type CommercialReminder,
  type CommercialReminderPayload,
} from '../../api/reminders.api';
import { firstError, formatDateTime } from '../../lib/commercial-labels';
import {
  isoToLocalInput,
  localInputToIso,
  reminderBadge,
  reminderState,
} from '../../lib/pipeline';

function ReminderCard({ reminder, onChanged }: { reminder: CommercialReminder; onChanged: () => void }) {
  const state = reminderState(reminder);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(reminder.title);
  const [due, setDue] = useState(isoToLocalInput(reminder.dueAt));
  const [complete, { loading: completing }] = useMutation<{
    completeCommercialReminder: CommercialReminderPayload;
  }>(CompleteCommercialReminderMutation);
  const [update, { loading: saving }] = useMutation<{
    updateCommercialReminder: CommercialReminderPayload;
  }>(UpdateCommercialReminderMutation);

  async function toggle() {
    try {
      const res = await complete({
        variables: { id: reminder.id, completed: state !== 'done' },
      });
      const p = res.data?.completeCommercialReminder;
      if (p?.errors.length) toast.error(firstError(p.errors, 'Não foi possível atualizar o lembrete.'));
      else onChanged();
    } catch {
      toast.error('Não foi possível atualizar o lembrete.');
    }
  }

  async function save() {
    const dueAt = localInputToIso(due);
    if (!title.trim() || !dueAt) {
      toast.error('Preencha a descrição e a data do lembrete.');
      return;
    }
    try {
      const res = await update({
        variables: { input: { id: reminder.id, title: title.trim(), dueAt } },
      });
      const p = res.data?.updateCommercialReminder;
      if (!p?.reminder) {
        toast.error(firstError(p?.errors, 'Não foi possível salvar o lembrete.'));
        return;
      }
      toast.success('Lembrete atualizado.');
      setEditing(false);
      onChanged();
    } catch {
      toast.error('Não foi possível salvar o lembrete.');
    }
  }

  const Icon = state === 'overdue' ? AlertCircle : state === 'done' ? CheckCircle2 : Bell;
  return (
    <li
      data-testid={`reminder-${reminder.id}`}
      className={cn(
        'rounded-lg border border-l-4 p-sm',
        state === 'overdue' && 'border-error-200 border-l-error-500 bg-error-50',
        state === 'upcoming' && 'border-neutral-200 border-l-primary-500 bg-white',
        state === 'done' && 'border-neutral-200 border-l-success-500 bg-white opacity-60',
      )}
    >
      <div className="flex items-start gap-sm">
        <Icon
          aria-hidden
          className={cn(
            'mt-[2px] h-4 w-4 shrink-0',
            state === 'overdue' && 'text-error-500',
            state === 'upcoming' && 'text-primary-500',
            state === 'done' && 'text-success-600',
          )}
        />
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'break-words text-sm font-semibold',
              state === 'done' ? 'text-neutral-500 line-through' : 'text-neutral-900',
            )}
          >
            {reminder.title}
          </p>
          <p className="flex flex-wrap items-center gap-xs text-xs text-neutral-600">
            <span>{formatDateTime(reminder.dueAt)}</span>
            <span
              className={cn(
                'rounded-full px-xs text-[11px] font-semibold',
                state === 'overdue' && 'bg-error-100 text-error-700',
                state === 'upcoming' && 'bg-primary-50 text-primary-700',
                state === 'done' && 'bg-success-50 text-success-700',
              )}
            >
              {state === 'done' ? 'resolvido' : reminderBadge(reminder.dueAt)}
            </span>
            {reminder.source === 'auto' && (
              <span className="rounded-full bg-neutral-100 px-xs text-[11px] font-semibold text-neutral-600">
                automático
              </span>
            )}
          </p>
          {reminder.createdBy && (
            <p className="text-[11px] text-neutral-500">Criado por {reminder.createdBy.displayName}</p>
          )}
        </div>
      </div>
      {editing ? (
        <div className="mt-sm space-y-xs">
          <Label htmlFor={`rem-title-${reminder.id}`} className="text-xs font-semibold text-neutral-700">
            Descrição
          </Label>
          <Textarea
            id={`rem-title-${reminder.id}`}
            rows={2}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Label htmlFor={`rem-due-${reminder.id}`} className="text-xs font-semibold text-neutral-700">
            Data e hora
          </Label>
          <Input
            id={`rem-due-${reminder.id}`}
            type="datetime-local"
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
          <div className="flex justify-end gap-xs">
            <Button type="button" variant="outline" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
            <Button type="button" disabled={saving} onClick={() => void save()}>
              Salvar
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-xs flex flex-wrap justify-end gap-xs">
          {state !== 'done' && (
            <Button
              type="button"
              variant="ghost"
              className="h-9 px-sm text-xs"
              onClick={() => {
                setTitle(reminder.title);
                setDue(isoToLocalInput(reminder.dueAt));
                setEditing(true);
              }}
            >
              <Pencil className="mr-xs h-3.5 w-3.5" aria-hidden />
              Editar
            </Button>
          )}
          <Button
            type="button"
            className={cn(
              'h-9 px-sm text-xs',
              state === 'overdue' && 'bg-error-500 text-white hover:bg-error-700',
              state === 'upcoming' && 'bg-success-600 text-white hover:bg-success-700',
            )}
            variant={state === 'done' ? 'outline' : 'default'}
            disabled={completing}
            onClick={() => void toggle()}
          >
            {state === 'done' ? 'Reabrir' : state === 'overdue' ? '✓ Resolver agora' : '✓ Resolver'}
          </Button>
        </div>
      )}
    </li>
  );
}

export function DealRemindersList({
  items,
  loading,
  onChanged,
  columns = 1,
}: {
  items: CommercialReminder[];
  loading: boolean;
  onChanged: () => void;
  columns?: 1 | 2;
}) {
  if (loading) return <Skeleton className="h-16 w-full" />;
  if (items.length === 0) {
    return <p className="text-sm italic text-neutral-500">Nenhum lembrete para este lead.</p>;
  }
  return (
    <ul className={cn('grid gap-sm', columns === 2 ? 'sm:grid-cols-2' : 'grid-cols-1')}>
      {items.map((r) => (
        <ReminderCard key={r.id} reminder={r} onChanged={onChanged} />
      ))}
    </ul>
  );
}

/** Formulário rápido "+ Lembrete" (hora padrão 09:30, hora local). */
export function QuickReminderForm({
  leadId,
  dealId,
  onClose,
  onCreated,
}: {
  leadId: string;
  dealId: string | null;
  onClose: () => void;
  onCreated: () => void;
}) {
  const today = isoToLocalInput(new Date().toISOString()).slice(0, 10);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('09:30');
  const [create, { loading }] = useMutation<{
    createCommercialReminder: CommercialReminderPayload;
  }>(CreateCommercialReminderMutation);

  async function submit() {
    const dueAt = localInputToIso(`${date || today}T${time || '09:30'}`);
    if (!title.trim() || !dueAt) return;
    try {
      const res = await create({
        variables: { input: { title: title.trim(), dueAt, leadId, dealId } },
      });
      const p = res.data?.createCommercialReminder;
      if (!p?.reminder) {
        toast.error(firstError(p?.errors, 'Não foi possível criar o lembrete.'));
        return;
      }
      toast.success('Lembrete criado.');
      onCreated();
      onClose();
    } catch {
      toast.error('Não foi possível criar o lembrete.');
    }
  }

  return (
    <form
      aria-label="Novo lembrete"
      data-testid="quick-reminder"
      className="space-y-sm rounded-lg border border-primary-100 bg-primary-50 p-md"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <h3 className="text-sm font-semibold text-neutral-800">Novo lembrete</h3>
      <div>
        <Label htmlFor="qr-title" className="text-xs font-semibold text-neutral-700">
          Descrição
        </Label>
        <Textarea
          id="qr-title"
          autoFocus
          rows={2}
          placeholder="Ex.: Retornar contato sobre orçamento..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-sm">
        <div>
          <Label htmlFor="qr-date" className="text-xs font-semibold text-neutral-700">
            Data
          </Label>
          <Input id="qr-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="qr-time" className="text-xs font-semibold text-neutral-700">
            Hora
          </Label>
          <Input id="qr-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>
      <div className="flex justify-end gap-xs">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={loading || !title.trim()}>
          Criar lembrete
        </Button>
      </div>
    </form>
  );
}
