import type { PipelinePeriod } from './pipeline';

const TZ = 'America/Sao_Paulo';

const ymdOf = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);

/** Período em pílulas -> intervalo AAAA-MM-DD no fuso de São Paulo (o relatório usa a data de entrada). */
export function periodToYmd(
  period: PipelinePeriod,
  customFrom: string,
  customTo: string,
  now = new Date(),
): { from: string; to: string } {
  const today = ymdOf(now);
  const [y, m] = today.split('-').map(Number) as [number, number];
  const mm = String(m).padStart(2, '0');
  if (period === 'today') return { from: today, to: today };
  if (period === 'week') {
    const dow = new Date(`${today}T12:00:00`).getDay();
    const back = dow === 0 ? 6 : dow - 1;
    const monday = new Date(`${today}T12:00:00`);
    monday.setDate(monday.getDate() - back);
    return { from: ymdOf(monday), to: today };
  }
  const monthStart = `${y}-${mm}-01`;
  if (period === 'month') return { from: monthStart, to: today };
  return { from: customFrom || monthStart, to: customTo || today };
}
