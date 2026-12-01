import { describe, expect, it } from 'vitest';
import type { CommercialDeal, CommercialStage } from '../api/deals.api';
import type { CommercialReminder } from '../api/reminders.api';
import {
  followUpStatus,
  formatMinutes,
  nextActions,
  resultCards,
  resultRange,
  slaCards,
} from '../lib/dashboard';
import { dueBucket, filterReminders } from '../lib/reminders';
import { periodToYmd } from '../lib/report-period';

const NOW = new Date('2026-12-02T15:00:00'); // quarta-feira

const deal = (over: Partial<CommercialDeal>) =>
  ({
    id: 'd',
    status: 'open',
    finalAmount: '1000.00',
    closedAt: null,
    stage: { id: 's1' },
    overdue: false,
    lastInteractionAt: null,
    stageEnteredAt: '2026-12-02T13:00:00',
    ...over,
  }) as CommercialDeal;

const rem = (over: Partial<CommercialReminder>) =>
  ({
    id: 'r',
    title: 'Ligar',
    dueAt: '2026-12-02T18:00:00',
    completedAt: null,
    lead: { id: 'l', fullName: 'Ana Souza' },
    createdBy: { id: 'm1', displayName: 'Bia' },
    ...over,
  }) as CommercialReminder;

describe('painel', () => {
  it('últimos 7 dias começa à meia-noite de 6 dias atrás', () => {
    const r = resultRange('last7', '', '', NOW);
    expect(r.from.getDate()).toBe(26);
    expect(r.from.getHours()).toBe(0);
  });
  it('resultado: ganhos/perdidos pelo fechamento, conversão e ativos', () => {
    const c = resultCards(
      [
        deal({ id: 'a' }),
        deal({ id: 'b', status: 'won', closedAt: '2026-12-01T10:00:00', finalAmount: '1200.00' }),
        deal({ id: 'c', status: 'lost', closedAt: '2026-12-01T10:00:00' }),
        deal({ id: 'd', status: 'won', closedAt: '2026-10-01T10:00:00' }),
      ],
      'month',
      '',
      '',
      NOW,
    );
    expect(c).toMatchObject({ won: 1, wonCents: 120000, lost: 1, conversion: 0.5, active: 1 });
  });
  it('prazo do funil só conta etapas abertas com prazo', () => {
    const stages = [
      { id: 's1', kind: 'open', slaDays: 2 },
      { id: 's2', kind: 'open', slaDays: null },
    ] as CommercialStage[];
    const s = slaCards(
      [deal({ id: 'a', overdue: true }), deal({ id: 'b', stage: { id: 's2' } as CommercialStage })],
      stages,
      NOW,
    );
    expect(s.withSla).toBe(1);
    expect(s.overdue).toBe(1);
    expect(formatMinutes(s.avgIdleMinutes)).toBe('2 h');
  });
  it('status das próximas ações e limite de 10', () => {
    expect(followUpStatus('2026-12-02T14:00:00', NOW)).toBe('overdue');
    expect(followUpStatus('2026-12-03T10:00:00', NOW)).toBe('urgent');
    expect(followUpStatus('2026-12-05T10:00:00', NOW)).toBe('ok');
    const many = Array.from({ length: 12 }, (_, i) => rem({ id: `r${i}` }));
    expect(nextActions(many)).toHaveLength(10);
    expect(nextActions([rem({ completedAt: 'x' })])).toHaveLength(0);
  });
});

describe('lembretes', () => {
  it('hoje é o dia de calendário; concluídos vão para o fim', () => {
    expect(dueBucket(rem({ dueAt: '2026-12-02T23:00:00' }), NOW)).toBe('today');
    expect(dueBucket(rem({ dueAt: '2026-12-03T08:00:00' }), NOW)).toBe('upcoming');
    expect(dueBucket(rem({ dueAt: '2026-12-02T10:00:00' }), NOW)).toBe('overdue');
    const list = filterReminders(
      [rem({ id: 'done', completedAt: 'x', dueAt: '2026-12-01T10:00:00' }), rem({ id: 'p' })],
      { search: '', status: '', due: '', owner: '' },
      NOW,
    );
    expect(list.map((r) => r.id)).toEqual(['p', 'done']);
  });
  it('prazo escolhido esconde concluídos; busca por nome do lead', () => {
    const list = [rem({ id: 'a' }), rem({ id: 'b', completedAt: 'x' })];
    expect(filterReminders(list, { search: '', status: '', due: 'today', owner: '' }, NOW)).toHaveLength(1);
    expect(filterReminders(list, { search: 'ana', status: 'pending', due: '', owner: '' }, NOW)).toHaveLength(1);
    expect(filterReminders(list, { search: 'zz', status: '', due: '', owner: '' }, NOW)).toHaveLength(0);
  });
});

describe('período do relatório', () => {
  it('semana de segunda a hoje; mês do dia 1', () => {
    expect(periodToYmd('week', '', '', NOW)).toEqual({ from: '2026-11-30', to: '2026-12-02' });
    expect(periodToYmd('month', '', '', NOW)).toEqual({ from: '2026-12-01', to: '2026-12-02' });
    expect(periodToYmd('custom', '2026-10-01', '', NOW)).toEqual({ from: '2026-10-01', to: '2026-12-02' });
  });
});
