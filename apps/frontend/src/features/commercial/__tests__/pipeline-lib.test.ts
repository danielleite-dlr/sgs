import { describe, expect, it } from 'vitest';
import type { CommercialDeal } from '../api/deals.api';
import {
  EMPTY_FILTERS,
  discountToCents,
  filterDeals,
  formatIdle,
  periodRange,
  pipelineMetrics,
  reminderBadge,
  reminderState,
} from '../lib/pipeline';

const NOW = new Date('2026-12-02T15:00:00'); // quarta-feira, hora local

function deal(over: Partial<CommercialDeal>): CommercialDeal {
  return {
    id: 'd',
    leadId: 'l',
    lead: { id: 'l', fullName: 'Ana Souza', phone: '(11) 99999-0000', email: null },
    status: 'open',
    finalAmount: '1000.00',
    packageName: 'Noiva Completo',
    beneficiaryName: null,
    createdAt: '2026-12-01T10:00:00',
    closedAt: null,
    stageEnteredAt: '2026-12-01T10:00:00',
    lastInteractionAt: null,
    ...over,
  } as CommercialDeal;
}

describe('periodRange', () => {
  it('semana começa na segunda', () => {
    const r = periodRange('week', '', '', NOW);
    expect(r.from.getDay()).toBe(1);
    expect(r.from.getDate()).toBe(30);
  });
  it('personalizado usa o dia inteiro', () => {
    const r = periodRange('custom', '2026-11-01', '2026-11-30', NOW);
    expect(r.from.getHours()).toBe(0);
    expect(r.to.getHours()).toBe(23);
  });
});

describe('filterDeals', () => {
  const deals = [
    deal({ id: 'a' }),
    deal({
      id: 'b',
      lead: { id: 'l2', fullName: 'Bia Lima', phone: '11 98888-7777', email: null },
      status: 'won',
      closedAt: '2026-11-15T10:00:00',
    }),
  ];
  it('busca por nome, telefone (dígitos) e pacote', () => {
    expect(filterDeals(deals, { ...EMPTY_FILTERS, search: 'bia' }, NOW).map((d) => d.id)).toEqual(['b']);
    expect(filterDeals(deals, { ...EMPTY_FILTERS, search: '98888' }, NOW).map((d) => d.id)).toEqual(['b']);
    expect(filterDeals(deals, { ...EMPTY_FILTERS, search: 'completo' }, NOW)).toHaveLength(2);
  });
  it('período usa criação para abertos e fechamento para fechados', () => {
    expect(filterDeals(deals, { ...EMPTY_FILTERS, period: 'month' }, NOW).map((d) => d.id)).toEqual(['a']);
    expect(filterDeals(deals, { ...EMPTY_FILTERS, status: 'won' }, NOW).map((d) => d.id)).toEqual(['b']);
  });
});

describe('pipelineMetrics', () => {
  it('conta iniciadas, fechados (com valor) e em andamento', () => {
    const m = pipelineMetrics(
      [
        deal({ id: 'a' }),
        deal({ id: 'b', status: 'won', closedAt: '2026-12-02T09:00:00', finalAmount: '1200.00' }),
        deal({ id: 'c', createdAt: '2026-10-01T10:00:00' }),
      ],
      'week',
      '',
      '',
      NOW,
    );
    expect(m).toEqual({ started: 2, won: 1, wonCents: 120000, inProgress: 1 });
  });
});

describe('discountToCents', () => {
  it('% sobre o preço, até 100 e 2 casas', () => {
    expect(discountToCents('pct', '10', 120000)).toBe(12000);
    expect(discountToCents('pct', '12,5', 100000)).toBe(12500);
    expect(discountToCents('pct', '101', 100000)).toBeNull();
    expect(discountToCents('pct', '1,234', 100000)).toBeNull();
  });
  it('R$ não passa do preço; vazio é zero', () => {
    expect(discountToCents('brl', '150,00', 100000)).toBe(15000);
    expect(discountToCents('brl', '2.000,00', 100000)).toBeNull();
    expect(discountToCents('brl', '', 100000)).toBe(0);
  });
});

describe('formatIdle / lembretes', () => {
  it('formata minutos, horas e dias', () => {
    expect(formatIdle('2026-12-02T14:50:00', NOW)).toBe('10 min');
    expect(formatIdle('2026-12-02T12:00:00', NOW)).toBe('3 h');
    expect(formatIdle('2026-11-13T15:00:00', NOW)).toBe('19 dias');
  });
  it('estado e selo do lembrete', () => {
    expect(reminderState({ completedAt: null, dueAt: '2026-11-30T09:30:00' }, NOW)).toBe('overdue');
    expect(reminderState({ completedAt: '2026-12-01T00:00:00', dueAt: '2026-11-30T09:30:00' }, NOW)).toBe('done');
    expect(reminderBadge('2026-11-30T09:30:00', NOW)).toBe('atrasado 2 dias');
    expect(reminderBadge('2026-12-02T18:00:00', NOW)).toBe('hoje');
    expect(reminderBadge('2026-12-03T09:30:00', NOW)).toBe('amanhã');
    expect(reminderBadge('2026-12-06T09:30:00', NOW)).toBe('em 4 dias');
  });
});
