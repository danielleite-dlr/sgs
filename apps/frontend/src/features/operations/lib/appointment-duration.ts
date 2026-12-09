/**
 * Quick 261209-dur: ajuste da duração de um atendimento já agendado. Mesma faixa do
 * backend (`appointment-duration.ts`); minutos livres, não só múltiplos da grade.
 */
export const MIN_DURATION_MINUTES = 5;
export const MAX_DURATION_MINUTES = 720;

/** Atalhos do painel: os tempos que o salão mais usa, com 40 min do pedido. */
export const DURATION_PRESETS = [30, 40, 45, 60, 90] as const;

/** Status em que a agenda ainda deixa mexer no horário (= MOVABLE_STATUSES do backend). */
const ADJUSTABLE_STATUSES = ['scheduled', 'confirmed', 'in_progress'];

export function canAdjustDuration(status: string): boolean {
  return ADJUSTABLE_STATUSES.includes(status);
}

/** Minutos digitados, ou null quando não dá para usar (vazio, não número, fora da faixa). */
export function parseDurationInput(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,4}$/.test(trimmed)) return null;
  const minutes = Number(trimmed);
  if (minutes < MIN_DURATION_MINUTES || minutes > MAX_DURATION_MINUTES) return null;
  return minutes;
}

/** "40 min", "1h", "1h30" — como a recepção fala. */
export function formatDurationLabel(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '—';
  const whole = Math.round(minutes);
  if (whole < 60) return `${whole} min`;
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  return rest === 0 ? `${hours}h` : `${hours}h${String(rest).padStart(2, '0')}`;
}

export function durationMinutesOf(startsAt: string | Date, endsAt: string | Date): number {
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.round((end - start) / 60000);
}

/** Fim que a duração escolhida produz, para o painel avisar antes de salvar. */
export function endFromDuration(startsAt: string | Date, minutes: number): Date {
  return new Date(new Date(startsAt).getTime() + minutes * 60000);
}
