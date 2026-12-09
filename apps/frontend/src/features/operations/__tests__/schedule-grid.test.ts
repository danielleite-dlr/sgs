import { describe, expect, it } from 'vitest';
import {
  GRID_END_HOUR,
  GRID_SLOTS,
  GRID_START_HOUR,
  initialScrollTop,
  minutesFromGridStart,
  shiftStartBySlots,
  slotsFromDelta,
} from '../lib/schedule-grid';

describe('schedule-grid', () => {
  it('faixa fixa 07h-22h', () => {
    expect(GRID_START_HOUR).toBe(7);
    expect(GRID_END_HOUR).toBe(22);
    expect(GRID_SLOTS).toHaveLength(30);
    expect(GRID_SLOTS[0].label).toBe('07:00');
    expect(GRID_SLOTS[29].label).toBe('21:30');
  });
  it('minutesFromGridStart', () => {
    expect(minutesFromGridStart(new Date(2026, 10, 4, 9, 30))).toBe(150);
  });
  it('shiftStartBySlots', () => {
    const base = new Date(2026, 10, 4, 10, 0);
    expect(shiftStartBySlots(base, 3)).toEqual(new Date(2026, 10, 4, 11, 30));
    expect(shiftStartBySlots(base, -2)).toEqual(new Date(2026, 10, 4, 9, 0));
  });
  it('slotsFromDelta', () => {
    expect(slotsFromDelta(95, 48)).toBe(2);
    expect(slotsFromDelta(-20, 48)).toBe(0);
    expect(Object.is(slotsFromDelta(-20, 48), 0)).toBe(true);
  });
});

describe('initialScrollTop (quick 261209-agd)', () => {
  const day = (h: number, m = 0) => new Date(2026, 11, 9, h, m).toISOString();

  it('para duas horas antes do primeiro atendimento', () => {
    // 14:00 - 2h = 12:00; 12:00 é o slot 10 a partir das 07:00.
    expect(initialScrollTop([day(16), day(14), day(18, 30)], 48)).toBe(480);
  });

  it('respeita a altura da linha', () => {
    expect(initialScrollTop([day(14)], 32)).toBe(320);
  });

  it('alinha na meia hora quando o primeiro atendimento é quebrado', () => {
    // 10:40 - 2h = 08:40 → desce só até 08:30 (slot 3).
    expect(initialScrollTop([day(10, 40)], 48)).toBe(144);
  });

  it('não sobe acima do começo da faixa', () => {
    expect(initialScrollTop([day(9)], 48)).toBe(0);
    expect(initialScrollTop([day(7, 30)], 48)).toBe(0);
  });

  it('dia sem atendimento não mexe na rolagem', () => {
    expect(initialScrollTop([], 48)).toBeNull();
  });

  it('ignora data inválida', () => {
    expect(initialScrollTop(['nao-e-data', day(14)], 48)).toBe(480);
    expect(initialScrollTop(['nao-e-data'], 48)).toBeNull();
  });
});
