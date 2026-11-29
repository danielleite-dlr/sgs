import {
  computeDiscountShares,
  DISCOUNT_REASON_MAX,
  DiscountDef,
  DiscountItem,
  isDiscountEligible,
  resolveDiscountCents,
  validateDiscountInput,
} from './comanda-discount';

const item = (id: string, grossCents: number, eligible = true): DiscountItem => ({
  id,
  grossCents,
  eligible,
});

const sumShares = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);

describe('isDiscountEligible', () => {
  it('serviço do agendamento sem contrato é elegível', () => {
    expect(
      isDiscountEligible({ kind: 'service', contractId: null, appointmentId: 'a', packageId: null }),
    ).toBe(true);
  });

  it('unidade extra do pacote é elegível', () => {
    expect(
      isDiscountEligible({ kind: 'service', contractId: null, appointmentId: null, packageId: 'p' }),
    ).toBe(true);
  });

  it('produto não é elegível', () => {
    expect(
      isDiscountEligible({ kind: 'product', contractId: null, appointmentId: 'a', packageId: null }),
    ).toBe(false);
  });

  it('serviço coberto por contrato não é elegível', () => {
    expect(
      isDiscountEligible({ kind: 'service', contractId: 'c', appointmentId: 'a', packageId: null }),
    ).toBe(false);
  });

  it('serviço avulso da comanda não é elegível', () => {
    expect(
      isDiscountEligible({ kind: 'service', contractId: null, appointmentId: null, packageId: null }),
    ).toBe(false);
  });
});

describe('resolveDiscountCents', () => {
  it('10% de R$ 100,00 = R$ 10,00', () => {
    expect(resolveDiscountCents(10000, { type: 'percent', value: '10.00' })).toBe(1000);
  });

  it('10% de R$ 33,33 = R$ 3,33', () => {
    expect(resolveDiscountCents(3333, { type: 'percent', value: '10.00' })).toBe(333);
  });

  it('10% de R$ 33,35 arredonda half-up para R$ 3,34', () => {
    expect(resolveDiscountCents(3335, { type: 'percent', value: '10.00' })).toBe(334);
  });

  it('12,5% de R$ 100,00 = R$ 12,50', () => {
    expect(resolveDiscountCents(10000, { type: 'percent', value: '12.50' })).toBe(1250);
  });

  it('100% zera a base', () => {
    expect(resolveDiscountCents(10000, { type: 'percent', value: '100.00' })).toBe(10000);
  });

  it('R$ 15,00 de R$ 100,00', () => {
    expect(resolveDiscountCents(10000, { type: 'amount', value: '15.00' })).toBe(1500);
  });

  it('R$ acima da base fica limitado à base', () => {
    expect(resolveDiscountCents(10000, { type: 'amount', value: '150.00' })).toBe(10000);
  });
});

describe('computeDiscountShares', () => {
  it('sem desconto: todas as parcelas 0', () => {
    const r = computeDiscountShares([item('A', 10000), item('B', 5000)], null);
    expect(r.totalCents).toBe(0);
    expect(r.shares.get('A')).toBe(0);
    expect(r.shares.get('B')).toBe(0);
  });

  it('R$ 15,00 em A 100 e B 50 → 10 e 5', () => {
    const r = computeDiscountShares([item('A', 10000), item('B', 5000)], {
      type: 'amount',
      value: '15.00',
    });
    expect(r.shares.get('A')).toBe(1000);
    expect(r.shares.get('B')).toBe(500);
    expect(r.totalCents).toBe(1500);
  });

  it('R$ 10,00 em A 100, B 50, C 50 → 5, 2,50, 2,50', () => {
    const r = computeDiscountShares([item('A', 10000), item('B', 5000), item('C', 5000)], {
      type: 'amount',
      value: '10.00',
    });
    expect(r.shares.get('A')).toBe(500);
    expect(r.shares.get('B')).toBe(250);
    expect(r.shares.get('C')).toBe(250);
  });

  it('resto de centavos vai para o último item', () => {
    const r = computeDiscountShares([item('A', 3333), item('B', 3333), item('C', 3334)], {
      type: 'amount',
      value: '10.00',
    });
    expect(sumShares(r.shares)).toBe(1000);
    expect(r.totalCents).toBe(1000);
    expect(r.shares.get('C')!).toBeGreaterThanOrEqual(r.shares.get('A')!);
  });

  it('produto não recebe parcela; o serviço recebe tudo', () => {
    const r = computeDiscountShares([item('P', 3500, false), item('A', 10000)], {
      type: 'amount',
      value: '20.00',
    });
    expect(r.shares.get('P')).toBe(0);
    expect(r.shares.get('A')).toBe(2000);
    expect(r.totalCents).toBe(2000);
  });

  it('item elegível com bruto 0 recebe 0', () => {
    const r = computeDiscountShares([item('A', 10000), item('Z', 0)], {
      type: 'amount',
      value: '30.00',
    });
    expect(r.shares.get('Z')).toBe(0);
    expect(r.shares.get('A')).toBe(3000);
  });

  it('parcela acima do bruto é limitada e a sobra vai para item com folga', () => {
    // base 7, desconto 6: floor dá A 2, B 2 e o último C ficaria com 2 > bruto 1.
    const r = computeDiscountShares([item('A', 3), item('B', 3), item('C', 1)], {
      type: 'amount',
      value: '0.06',
    });
    expect(r.shares.get('C')).toBe(1);
    expect(r.shares.get('A')).toBe(3);
    expect(r.shares.get('B')).toBe(2);
    expect(r.totalCents).toBe(6);
  });

  it('base elegível 0 → total 0', () => {
    const r = computeDiscountShares([item('P', 5000, false)], { type: 'percent', value: '10.00' });
    expect(r.totalCents).toBe(0);
    expect(r.shares.get('P')).toBe(0);
  });

  it('propriedade: soma exata e 0 ≤ parcela ≤ bruto (200 casos)', () => {
    let s = 42;
    const rnd = (n: number) => {
      s = (s * 1103515245 + 12345) % 2147483648;
      return s % n;
    };
    for (let k = 0; k < 200; k++) {
      const n = 1 + rnd(6);
      const items: DiscountItem[] = [];
      for (let i = 0; i < n; i++) {
        items.push(item(`i${i}`, rnd(50001), rnd(4) !== 0));
      }
      const base = items.filter((i) => i.eligible).reduce((a, i) => a + i.grossCents, 0);
      const def: DiscountDef =
        rnd(2) === 0
          ? { type: 'percent', value: `${1 + rnd(100)}.00` }
          : { type: 'amount', value: fromCentsLocal(1 + rnd(Math.max(base, 1))) };
      const r = computeDiscountShares(items, def);
      const expected = resolveDiscountCents(base, def);
      expect(r.totalCents).toBe(expected);
      expect(sumShares(r.shares)).toBe(expected);
      for (const i of items) {
        const share = r.shares.get(i.id)!;
        expect(share).toBeGreaterThanOrEqual(0);
        expect(share).toBeLessThanOrEqual(i.grossCents);
        if (!i.eligible) expect(share).toBe(0);
      }
    }
  });
});

function fromCentsLocal(c: number): string {
  return `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
}

describe('validateDiscountInput', () => {
  const BASE = 15000;

  it('percentual válido é normalizado', () => {
    expect(validateDiscountInput({ type: 'percent', value: '10', reason: 'Cliente fiel' }, BASE)).toEqual({
      ok: true,
      def: { type: 'percent', value: '10.00' },
      reason: 'Cliente fiel',
    });
  });

  it('valor em R$ válido é normalizado e o motivo recebe trim', () => {
    expect(
      validateDiscountInput({ type: 'amount', value: '15.5', reason: '  Aniversário  ' }, BASE),
    ).toEqual({ ok: true, def: { type: 'amount', value: '15.50' }, reason: 'Aniversário' });
  });

  it.each([
    ['percent', '0'],
    ['amount', '0.00'],
  ])('valor zero (%s %s) vira sem desconto, sem exigir motivo', (type, value) => {
    const r = validateDiscountInput({ type, value, reason: '' }, BASE);
    expect(r).toEqual({ ok: true, def: null, reason: '' });
  });

  it('tipo inválido', () => {
    expect(validateDiscountInput({ type: 'fixo', value: '10', reason: 'Cliente fiel' }, BASE)).toMatchObject({
      ok: false,
      code: 'DISCOUNT_INVALID_TYPE',
      field: 'discount.type',
    });
  });

  it.each(['10,5', 'abc', '-1', '1.234'])('formato de valor inválido: %s', (value) => {
    expect(validateDiscountInput({ type: 'amount', value, reason: 'Cliente fiel' }, BASE)).toMatchObject({
      ok: false,
      code: 'DISCOUNT_INVALID_VALUE',
      field: 'discount.value',
    });
  });

  it('percentual acima de 100 é recusado', () => {
    expect(
      validateDiscountInput({ type: 'percent', value: '100.01', reason: 'Cliente fiel' }, BASE),
    ).toMatchObject({ ok: false, code: 'DISCOUNT_INVALID_PERCENT', field: 'discount.value' });
  });

  it('percentual de 100 é aceito', () => {
    expect(
      validateDiscountInput({ type: 'percent', value: '100', reason: 'Cliente fiel' }, BASE),
    ).toMatchObject({ ok: true, def: { type: 'percent', value: '100.00' } });
  });

  it('R$ acima do total elegível é recusado com o total na mensagem', () => {
    const r = validateDiscountInput({ type: 'amount', value: '150.01', reason: 'Cliente fiel' }, BASE);
    expect(r).toMatchObject({ ok: false, code: 'DISCOUNT_EXCEEDS_TOTAL', field: 'discount.value' });
    expect(r.ok === false && r.message).toContain('R$ 150,00');
  });

  it('R$ igual ao total elegível é aceito', () => {
    expect(
      validateDiscountInput({ type: 'amount', value: '150.00', reason: 'Cliente fiel' }, BASE),
    ).toMatchObject({ ok: true, def: { type: 'amount', value: '150.00' } });
  });

  it('valor > 0 sem base elegível é recusado', () => {
    expect(validateDiscountInput({ type: 'percent', value: '10', reason: 'Cliente fiel' }, 0)).toMatchObject({
      ok: false,
      code: 'DISCOUNT_NO_ELIGIBLE',
      field: 'discount.value',
    });
  });

  it('motivo curto é recusado', () => {
    expect(validateDiscountInput({ type: 'amount', value: '10', reason: '  ab ' }, BASE)).toMatchObject({
      ok: false,
      code: 'DISCOUNT_REASON_REQUIRED',
      field: 'discount.reason',
    });
  });

  it('motivo longo demais é recusado', () => {
    expect(
      validateDiscountInput(
        { type: 'amount', value: '10', reason: 'x'.repeat(DISCOUNT_REASON_MAX + 1) },
        BASE,
      ),
    ).toMatchObject({ ok: false, code: 'DISCOUNT_REASON_TOO_LONG', field: 'discount.reason' });
  });

  it('ordem: tipo antes do valor', () => {
    expect(validateDiscountInput({ type: 'fixo', value: 'abc', reason: '' }, BASE)).toMatchObject({
      code: 'DISCOUNT_INVALID_TYPE',
    });
  });

  it('ordem: motivo antes do range do % e da base', () => {
    expect(validateDiscountInput({ type: 'percent', value: '150', reason: '' }, 0)).toMatchObject({
      code: 'DISCOUNT_REASON_REQUIRED',
    });
  });

  it('ordem: range do % antes da base 0', () => {
    expect(validateDiscountInput({ type: 'percent', value: '150', reason: 'Cliente fiel' }, 0)).toMatchObject({
      code: 'DISCOUNT_INVALID_PERCENT',
    });
  });
});
