import { tzOffsetMs } from "../comandas/comanda-close-date";
import { SchedulingError } from "./scheduling-guard";

/**
 * Quick 261217-dat: mudar o DIA de um atendimento já agendado, sem mexer na hora.
 * Domínio puro (só Intl), para o serviço herdar as guardas de `moveAppointmentTx`.
 */

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface LocalClock {
  hour: number;
  minute: number;
  second: number;
}

/** Hora local (no fuso da org) de um instante. */
export function localClock(instant: Date, tz: string): LocalClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { hour: n("hour"), minute: n("minute"), second: n("second") };
}

/** Dia local AAAA-MM-DD; recusa o que não é data de calendário (31/02, por exemplo). */
export function parseLocalDay(day: string): { y: number; m: number; d: number } {
  const ok =
    DAY_RE.test(day) &&
    new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day;
  if (!ok) {
    throw new SchedulingError("INVALID_DATE", "Data inválida.", "date");
  }
  const [y, m, d] = day.split("-").map(Number);
  return { y, m, d };
}

/**
 * Mesmo horário local, em outro dia. Duas passadas de deslocamento: a primeira usa o
 * fuso do palpite em UTC, a segunda o do instante encontrado — num fuso com horário de
 * verão os dois podem diferir, e é o segundo que vale.
 */
export function sameLocalTimeOn(instant: Date, day: string, tz: string): Date {
  const { y, m, d } = parseLocalDay(day);
  const { hour, minute, second } = localClock(instant, tz);
  const naive = Date.UTC(y, m - 1, d, hour, minute, second);
  const first = new Date(naive - tzOffsetMs(new Date(naive), tz));
  return new Date(naive - tzOffsetMs(first, tz));
}
