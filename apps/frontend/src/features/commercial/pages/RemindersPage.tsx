import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Link, useSearchParams } from 'react-router-dom';
import { Bell, CheckCircle2, Circle, Clock, ExternalLink, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  CommercialLeadNameQuery,
  CommercialReminderQuery,
  CommercialRemindersQuery,
  CompleteCommercialReminderMutation,
  DeleteCommercialReminderMutation,
  type CommercialReminder,
} from '../api/reminders.api';
import { useCommercialAccess } from '../commercial-permissions';
import { PillGroup } from '../components/pipeline/PeriodChips';
import { ReminderFormDialog } from '../components/ReminderFormDialog';
import { KIND_LABEL, firstError, formatDateTime } from '../lib/commercial-labels';
import {
  DUE_OPTIONS,
  REMINDER_STATUS_OPTIONS,
  dueBucket,
  filterReminders,
  type DueFilter,
  type ReminderStatusFilter,
} from '../lib/reminders';

type RemindersData = { commercialReminders: { items: CommercialReminder[]; total: number } };

/** Onde abrir o lembrete: o negócio no painel do Pipeline ou a ficha do lead. */
function targetOf(r: CommercialReminder): string | null {
  if (r.dealId) return `/comercial/pipeline?negocio=${r.dealId}`;
  if (r.lead) return `/comercial/leads/${r.lead.id}`;
  return null;
}

interface ItemProps {
  reminder: CommercialReminder;
  now: Date;
  highlight?: boolean;
  showOwner: boolean;
  onComplete: (r: CommercialReminder, completed: boolean) => void;
  onEdit: (r: CommercialReminder) => void;
  onDelete: (r: CommercialReminder) => void;
}

function ReminderRow({ reminder: r, now, highlight, showOwner, onComplete, onEdit, onDelete }: ItemProps) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (highlight && typeof ref.current?.scrollIntoView === 'function') {
      ref.current.scrollIntoView({ block: 'center' });
    }
  }, [highlight]);
  const done = !!r.completedAt;
  const bucket = dueBucket(r, now);
  const target = targetOf(r);

  return (
    <li
      ref={ref}
      data-testid={`reminder-${r.id}`}
      data-highlight={highlight ? 'true' : undefined}
      className={cn(
        'flex items-start gap-sm px-md py-sm',
        bucket === 'overdue' && 'bg-warning-50',
        highlight && 'ring-2 ring-inset ring-primary-300',
      )}
    >
      <button
        type="button"
        aria-label={done ? `Reabrir ${r.title}` : `Concluir ${r.title}`}
        title={done ? 'Marcar como pendente' : 'Marcar como concluído'}
        onClick={() => onComplete(r, !done)}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-neutral-100"
      >
        {done ? (
          <CheckCircle2 className="h-5 w-5 text-success-700" />
        ) : (
          <Circle className="h-5 w-5 text-neutral-400" />
        )}
      </button>
      <div className="min-w-0 flex-1 py-[2px]">
        <p
          className={cn(
            'break-words text-sm font-bold',
            done ? 'text-neutral-500 line-through' : 'text-neutral-900',
          )}
        >
          {r.lead?.fullName ?? 'Sem lead'}
        </p>
        <p className="flex flex-wrap items-center gap-x-xs text-xs text-neutral-600">
          <span className="break-words">{r.title}</span>
          <span aria-hidden>•</span>
          <span className="inline-flex items-center gap-[2px] tabular-nums">
            <Clock className="h-3 w-3" aria-hidden />
            {formatDateTime(r.dueAt)}
          </span>
          {showOwner && r.createdBy && (
            <>
              <span aria-hidden>•</span>
              <span>{r.createdBy.displayName}</span>
            </>
          )}
          {r.dealKind && (
            <>
              <span aria-hidden>•</span>
              <span>
                {KIND_LABEL[r.dealKind] ?? r.dealKind}
                {r.dealStageName ? ` · ${r.dealStageName}` : ''}
              </span>
            </>
          )}
        </p>
        {r.description && (
          <p className="mt-[2px] break-words text-xs text-neutral-600">{r.description}</p>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-xs">
        {bucket === 'overdue' && (
          <span className="rounded-full bg-warning-100 px-sm text-[11px] font-bold uppercase text-warning-700">
            Atrasado
          </span>
        )}
        {bucket === 'today' && (
          <span className="rounded-full bg-success-50 px-sm text-[11px] font-bold uppercase text-success-700">
            Hoje
          </span>
        )}
        {done && (
          <span className="rounded-full bg-neutral-100 px-sm text-[11px] font-bold uppercase text-neutral-600">
            Concluído
          </span>
        )}
        {r.source === 'auto' && (
          <span className="rounded-full bg-neutral-100 px-sm text-[11px] font-semibold text-neutral-600">
            automático
          </span>
        )}
        {target && (
          <Link
            to={target}
            title={r.dealId ? 'Abrir o negócio no Pipeline' : 'Abrir a ficha do lead'}
            aria-label={`Abrir ${r.lead?.fullName ?? r.title}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-primary-700"
          >
            <ExternalLink className="h-4 w-4" />
          </Link>
        )}
        {!done && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            aria-label={`Editar ${r.title}`}
            onClick={() => onEdit(r)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          aria-label={`Excluir ${r.title}`}
          onClick={() => onDelete(r)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </li>
  );
}

export function RemindersPage() {
  const { isManager } = useCommercialAccess();
  const [params, setParams] = useSearchParams();
  const highlightId = params.get('lembrete');
  const leadId = params.get('lead');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ReminderStatusFilter>('');
  const [due, setDue] = useState<DueFilter>('');
  const [owner, setOwner] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CommercialReminder | null>(null);

  // "agora" recalculado a cada minuto (atrasado/hoje mudam sozinhos)
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const base = { leadId: leadId || null, offset: 0 };
  const pending = useQuery<RemindersData>(CommercialRemindersQuery, {
    variables: { filter: { ...base, status: 'pending', limit: 200 } },
    fetchPolicy: 'cache-and-network',
  });
  const done = useQuery<RemindersData>(CommercialRemindersQuery, {
    variables: { filter: { ...base, status: 'done', limit: 100 } },
    fetchPolicy: 'cache-and-network',
  });
  const highlighted = useQuery<{ commercialReminder: CommercialReminder | null }>(
    CommercialReminderQuery,
    { variables: { id: highlightId }, skip: !highlightId, fetchPolicy: 'network-only' },
  );
  const leadInfo = useQuery<{ commercialLead: { id: string; fullName: string } | null }>(
    CommercialLeadNameQuery,
    { variables: { id: leadId }, skip: !leadId },
  );

  const all = useMemo(() => {
    const list = [
      ...(pending.data?.commercialReminders.items ?? []),
      ...(done.data?.commercialReminders.items ?? []),
    ];
    const pin = highlighted.data?.commercialReminder;
    if (pin && !list.some((r) => r.id === pin.id)) list.unshift(pin);
    return list;
  }, [pending.data, done.data, highlighted.data]);

  const owners = useMemo(
    () =>
      Array.from(new Set(all.map((r) => r.createdBy?.displayName).filter((n): n is string => !!n))).sort(
        (a, b) => a.localeCompare(b, 'pt-BR'),
      ),
    [all],
  );
  const visible = useMemo(
    () => filterReminders(all, { search, status, due, owner }, now),
    [all, search, status, due, owner, now],
  );
  const overdueCount = all.filter((r) => dueBucket(r, now) === 'overdue').length;
  const todayCount = all.filter((r) => dueBucket(r, now) === 'today').length;
  const loading = (pending.loading || done.loading) && all.length === 0;
  const error = pending.error ?? done.error;

  const [complete] = useMutation(CompleteCommercialReminderMutation);
  const [remove] = useMutation(DeleteCommercialReminderMutation);

  function refresh() {
    void pending.refetch();
    void done.refetch();
    if (highlightId) void highlighted.refetch();
  }

  async function handleComplete(r: CommercialReminder, completed: boolean) {
    try {
      const res = await complete({ variables: { id: r.id, completed } });
      const p = res.data?.completeCommercialReminder;
      if (!p?.reminder) {
        toast.error(firstError(p?.errors, 'Não foi possível atualizar o lembrete.'));
        return;
      }
      toast.success(completed ? 'Lembrete concluído' : 'Lembrete reaberto');
      refresh();
    } catch {
      toast.error('Não foi possível atualizar o lembrete.');
    }
  }

  async function handleDelete(r: CommercialReminder) {
    if (!window.confirm(`Excluir o lembrete "${r.title}"?`)) return;
    try {
      const res = await remove({ variables: { id: r.id } });
      const p = res.data?.deleteCommercialReminder;
      if (!p?.ok) {
        toast.error(firstError(p?.errors, 'Não foi possível excluir o lembrete.'));
        return;
      }
      toast.success('Lembrete excluído');
      refresh();
    } catch {
      toast.error('Não foi possível excluir o lembrete.');
    }
  }

  function clearLead() {
    const next = new URLSearchParams(params);
    next.delete('lead');
    setParams(next, { replace: true });
  }

  return (
    <div>
      <div className="mb-md flex flex-wrap items-start justify-between gap-sm">
        <div>
          <h1 className="font-serif text-headline-lg text-neutral-800">Lembretes</h1>
          <p className="text-sm text-neutral-600">Visualize e gerencie seus próximos follow-ups.</p>
        </div>
        <div className="flex flex-wrap items-center gap-xs">
          {overdueCount > 0 && (
            <span
              data-testid="count-overdue"
              className="rounded-full border border-warning-200 bg-warning-50 px-sm py-[2px] text-xs font-semibold text-warning-700"
            >
              {overdueCount} atrasado{overdueCount > 1 ? 's' : ''}
            </span>
          )}
          {todayCount > 0 && (
            <span
              data-testid="count-today"
              className="rounded-full border border-success-200 bg-success-50 px-sm py-[2px] text-xs font-semibold text-success-700"
            >
              {todayCount} para hoje
            </span>
          )}
          <Button
            type="button"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="mr-xs h-4 w-4" aria-hidden />
            Novo lembrete
          </Button>
        </div>
      </div>

      {leadId && (
        <div className="mb-md flex flex-wrap items-center gap-sm text-sm text-neutral-700">
          <span>Filtrando por {leadInfo.data?.commercialLead?.fullName ?? 'lead'}</span>
          <Button type="button" variant="outline" size="sm" onClick={clearLead}>
            Limpar filtro
          </Button>
        </div>
      )}
      {highlightId && !highlighted.loading && !highlighted.data?.commercialReminder && (
        <p role="alert" className="mb-md text-sm text-warning-700">
          Lembrete não encontrado ou sem acesso
        </p>
      )}

      <div className="mb-md space-y-sm rounded-lg border border-neutral-200 bg-white p-md">
        <div className="relative max-w-md">
          <Search aria-hidden className="absolute left-sm top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            aria-label="Buscar por nome do lead"
            placeholder="Buscar por nome do lead..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-[40px] w-full rounded-md border border-neutral-200 pl-xl pr-sm text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-md">
          <div className="flex flex-wrap items-center gap-xs">
            <span className="text-xs font-semibold text-neutral-600">Status:</span>
            <PillGroup
              label="Status"
              options={REMINDER_STATUS_OPTIONS}
              value={status}
              onChange={setStatus}
              allLabel="Todos"
            />
          </div>
          <div className="flex flex-wrap items-center gap-xs">
            <span className="text-xs font-semibold text-neutral-600">Prazo:</span>
            <PillGroup label="Prazo" options={DUE_OPTIONS} value={due} onChange={setDue} allLabel="Todos" />
          </div>
          {isManager && owners.length > 1 && (
            <div className="flex flex-wrap items-center gap-xs">
              <span className="text-xs font-semibold text-neutral-600">Responsável:</span>
              <PillGroup
                label="Responsável"
                toggleable
                options={owners.map((n) => ({ code: n, label: n }))}
                value={owner}
                onChange={setOwner}
                allLabel="Todos"
              />
            </div>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-md text-sm text-error-700">
          Não foi possível carregar os lembretes.
        </p>
      )}
      {loading ? (
        <Skeleton className="h-32 w-full" />
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center gap-xs rounded-lg border border-dashed border-neutral-200 bg-white py-2xl text-center">
          <Bell className="h-8 w-8 text-neutral-300" aria-hidden />
          <p className="font-semibold text-neutral-700">Nenhum lembrete encontrado</p>
          <p className="text-sm text-neutral-500">
            Tente ajustar os filtros ou crie um novo lembrete.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-neutral-200 overflow-hidden rounded-lg border border-neutral-200 bg-white">
          {visible.map((r) => (
            <ReminderRow
              key={r.id}
              reminder={r}
              now={now}
              highlight={r.id === highlightId}
              showOwner={isManager}
              onComplete={(x, c) => void handleComplete(x, c)}
              onEdit={(x) => {
                setEditing(x);
                setFormOpen(true);
              }}
              onDelete={(x) => void handleDelete(x)}
            />
          ))}
        </ul>
      )}

      <ReminderFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        reminder={editing}
        defaultLeadId={leadId}
        onSaved={refresh}
      />
    </div>
  );
}
