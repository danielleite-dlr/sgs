import { describe, expect, it } from 'vitest';
import {
  DISCOUNT_ACTION_LABEL,
  describeDiscount,
  estimateDiscountCents,
  formatOrgDateTime,
} from '../discount';

describe('estimateDiscountCents', () => {
  it('% com arredondamento half-up em centavos', () => {
    expect(estimateDiscountCents(15000, 'percent', '10.00')).toBe(1500);
    expect(estimateDiscountCents(3335, 'percent', '10.00')).toBe(334);
  });
  it('R$ limitado ao total', () => {
    expect(estimateDiscountCents(15000, 'amount', '20.00')).toBe(2000);
    expect(estimateDiscountCents(15000, 'amount', '200.00')).toBe(15000);
  });
  it('sem valor ou zero é 0', () => {
    expect(estimateDiscountCents(15000, 'percent', '')).toBe(0);
    expect(estimateDiscountCents(15000, 'amount', '0.00')).toBe(0);
  });
});

describe('describeDiscount', () => {
  it('% sem zeros à direita, com o valor em R$', () => {
    expect(describeDiscount({ type: 'percent', value: '10.00', amount: '15.00' })).toBe(
      '10% (R$ 15,00)',
    );
    expect(describeDiscount({ type: 'percent', value: '12.50', amount: '18.75' })).toBe(
      '12,5% (R$ 18,75)',
    );
  });
  it('R$ mostra só o valor', () => {
    expect(describeDiscount({ type: 'amount', value: '20.00', amount: '20.00' })).toBe('R$ 20,00');
  });
});

describe('formatOrgDateTime', () => {
  it('data e hora no fuso do salão', () => {
    expect(formatOrgDateTime('2026-11-28T17:05:00.000Z')).toBe('28/11/2026 14:05');
  });
});

describe('DISCOUNT_ACTION_LABEL', () => {
  it('rótulos das ações do histórico', () => {
    expect(DISCOUNT_ACTION_LABEL).toEqual({
      granted: 'Concedido',
      changed: 'Alterado',
      removed: 'Removido',
    });
  });
});
