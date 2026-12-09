/** D-25: faixa visível fixa da agenda; sem horário de funcionamento. */
export const GRID_START_HOUR = 7;
export const GRID_END_HOUR = 22; // exclusivo: último slot 21:30
export const SLOT_MINUTES = 30;

export interface GridSlot {
  hour: number;
  minute: number;
  label: string;
}

export const GRID_SLOTS: GridSlot[] = Array.from(
  { length: ((GRID_END_HOUR - GRID_START_HOUR) * 60) / SLOT_MINUTES },
  (_, i) => {
    const total = GRID_START_HOUR * 60 + i * SLOT_MINUTES;
    const hour = Math.floor(total / 60);
    const minute = total % 60;
    return {
      hour,
      minute,
      label: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    };
  },
);

export function minutesFromGridStart(d: Date): number {
  return (d.getHours() - GRID_START_HOUR) * 60 + d.getMinutes();
}

export function shiftStartBySlots(start: Date, slots: number): Date {
  return new Date(start.getTime() + slots * SLOT_MINUTES * 60_000);
}

export function slotsFromDelta(deltaY: number, slotHeight: number): number {
  const n = Math.round(deltaY / slotHeight);
  return n === 0 ? 0 : n;
}

/** Horas de folga acima do primeiro atendimento na abertura da agenda (quick 261209-agd). */
export const SCROLL_LEAD_HOURS = 2;

/**
 * Rolagem inicial (px) da grade do dia: duas horas antes do primeiro atendimento,
 * nunca antes do começo da faixa. `null` quando o dia não tem atendimento — aí a
 * grade fica como está, no topo (07:00).
 */
export function initialScrollTop(
  starts: readonly (string | Date)[],
  slotHeight: number,
): number | null {
  let firstMinutes: number | null = null;
  for (const start of starts) {
    const d = start instanceof Date ? start : new Date(start);
    if (Number.isNaN(d.getTime())) continue;
    const minutes = d.getHours() * 60 + d.getMinutes();
    if (firstMinutes === null || minutes < firstMinutes) firstMinutes = minutes;
  }
  if (firstMinutes === null) return null;
  const target = firstMinutes - SCROLL_LEAD_HOURS * 60 - GRID_START_HOUR * 60;
  if (target <= 0) return 0;
  return Math.floor(target / SLOT_MINUTES) * slotHeight;
}
