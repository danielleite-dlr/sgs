import { Prisma } from '@prisma/client';
import { nextFollowUpOffset, FOLLOW_UP_DAYS } from './commercial-followup';
import {
  describeDealUpdate,
  formatBrl,
  formatDateTimeTz,
  formatDay,
  type DealSnapshot,
} from './commercial-history';

const base: DealSnapshot = {
  kind: 'noiva',
  beneficiaryName: null,
  eventDate: new Date('2027-05-10T00:00:00.000Z'),
  packageName: 'Noiva Completo',
  discountAmount: new Prisma.Decimal('0'),
  finalAmount: new Prisma.Decimal('1200'),
  source: 'instagram',
  location: 'Estúdio',
  notes: null,
};

describe('describeDealUpdate', () => {
  it('sem mudança devolve null', () => {
    expect(describeDealUpdate(base, { ...base })).toBeNull();
    // Decimal com escala diferente é o mesmo valor
    expect(
      describeDealUpdate(base, { ...base, finalAmount: new Prisma.Decimal('1200.00') }),
    ).toBeNull();
  });

  it('lista cada campo alterado com antes → depois', () => {
    const text = describeDealUpdate(base, {
      ...base,
      eventDate: new Date('2027-06-01T00:00:00.000Z'),
      packageName: 'Noiva Premium',
      discountAmount: new Prisma.Decimal('100'),
      finalAmount: new Prisma.Decimal('1400'),
      location: null,
    });
    expect(text).toBe(
      'Dados atualizados: data do evento 10/05/2027 → 01/06/2027; pacote Noiva Completo → Noiva Premium; ' +
        'desconto R$ 0,00 → R$ 100,00; valor R$ 1.200,00 → R$ 1.400,00; local Estúdio → —.',
    );
  });

  it('data apagada e observações', () => {
    expect(describeDealUpdate(base, { ...base, eventDate: null, notes: 'x' })).toBe(
      'Dados atualizados: data do evento 10/05/2027 → sem data; observações alteradas.',
    );
  });
});

describe('formatação', () => {
  it('dia, dinheiro e data/hora no fuso', () => {
    expect(formatDay(new Date('2027-01-02T00:00:00.000Z'))).toBe('02/01/2027');
    expect(formatBrl('1234.5')).toBe('R$ 1.234,50');
    expect(formatBrl(null)).toBe('—');
    expect(formatDateTimeTz(new Date('2026-12-02T12:30:00.000Z'), 'America/Sao_Paulo')).toBe(
      '02/12/2026 09:30',
    );
  });
});

describe('cadência de follow-up', () => {
  it('1, 2, 4, 7 e 14 dias; depois para', () => {
    expect(FOLLOW_UP_DAYS).toEqual([1, 2, 4, 7, 14]);
    expect([0, 1, 2, 3, 4].map(nextFollowUpOffset)).toEqual([1, 2, 4, 7, 14]);
    expect(nextFollowUpOffset(5)).toBeNull();
  });
});
