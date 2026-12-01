import type { CommercialReminder } from '../api/reminders.api';

export type ReminderStatusFilter = 'pending' | 'done' | '';
export type DueFilter = 'overdue' | 'today' | 'upcoming' | '';
export type DueBucket = 'overdue' | 'today' | 'upcoming' | 'done';

export const REMINDER_STATUS_OPTIONS: { code: Exclude<ReminderStatusFilter, ''>; label: string }[] = [
  { code: 'pending', label: 'Pendentes' },
  { code: 'done', label: 'Concluídos' },
];

export const DUE_OPTIONS: { code: Exclude<DueFilter, ''>; label: string }[] = [
  { code: 'overdue', label: 'Atrasado' },
  { code: 'today', label: 'Hoje' },
  { code: 'upcoming', label: 'Próximos' },
];

const TZ = 'America/Sao_Paulo';
const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);

/** Situação do lembrete: concluído, atrasado, hoje (dia de calendário) ou próximo. */
export function dueBucket(r: Pick<CommercialReminder, 'completedAt' | 'dueAt'>, now = new Date()): DueBucket {
  if (r.completedAt) return 'done';
  const due = new Date(r.dueAt);
  if (due.getTime() < now.getTime()) return 'overdue';
  return dayKey(due) === dayKey(now) ? 'today' : 'upcoming';
}

export interface ReminderFilters {
  search: string;
  status: ReminderStatusFilter;
  due: DueFilter;
  /** Nome do responsável ('' = todos). */
  owner: string;
}

/**
 * Filtra e ordena: pendentes antes dos concluídos; dentro de cada grupo, por data.
 * Com um prazo escolhido, os concluídos saem da lista.
 */
export function filterReminders(
  list: CommercialReminder[],
  f: ReminderFilters,
  now = new Date(),
): CommercialReminder[] {
  const q = f.search.trim().toLowerCase();
  return list
    .filter((r) => {
      const b = dueBucket(r, now);
      if (f.status === 'pending' && b === 'done') return false;
      if (f.status === 'done' && b !== 'done') return false;
      if (f.due && b !== f.due) return false;
      if (f.owner && r.createdBy?.displayName !== f.owner) return false;
      if (q && !(r.lead?.fullName ?? '').toLowerCase().includes(q) && !r.title.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const da = a.completedAt ? 1 : 0;
      const db = b.completedAt ? 1 : 0;
      if (da !== db) return da - db;
      return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
    });
}
