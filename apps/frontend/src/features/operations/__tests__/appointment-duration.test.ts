import { describe, expect, it } from 'vitest';
import {
  MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  canAdjustDuration,
  durationMinutesOf,
  endFromDuration,
  formatDurationLabel,
  parseDurationInput,
} from '../lib/appointment-duration';

describe('parseDurationInput', () => {
  it('aceita os minutos do pedido e os extremos da faixa', () => {
    expect(parseDurationInput('30')).toBe(30);
    expect(parseDurationInput('40')).toBe(40);
    expect(parseDurationInput(' 45 ')).toBe(45);
    expect(parseDurationInput(String(MIN_DURATION_MINUTES))).toBe(MIN_DURATION_MINUTES);
    expect(parseDurationInput(String(MAX_DURATION_MINUTES))).toBe(MAX_DURATION_MINUTES);
  });

  it('recusa vazio, texto e fora da faixa', () => {
    expect(parseDurationInput('')).toBeNull();
    expect(parseDurationInput('meia hora')).toBeNull();
    expect(parseDurationInput('0')).toBeNull();
    expect(parseDurationInput('4')).toBeNull();
    expect(parseDurationInput('721')).toBeNull();
    expect(parseDurationInput('-30')).toBeNull();
    expect(parseDurationInput('40.5')).toBeNull();
  });
});

describe('formatDurationLabel', () => {
  it('escreve como a recepção fala', () => {
    expect(formatDurationLabel(40)).toBe('40 min');
    expect(formatDurationLabel(60)).toBe('1h');
    expect(formatDurationLabel(90)).toBe('1h30');
    expect(formatDurationLabel(125)).toBe('2h05');
    expect(formatDurationLabel(0)).toBe('—');
  });
});

describe('duração do agendamento', () => {
  it('conta os minutos do intervalo', () => {
    expect(
      durationMinutesOf('2026-12-09T10:00:00.000Z', '2026-12-09T11:00:00.000Z'),
    ).toBe(60);
    expect(durationMinutesOf('não é data', '2026-12-09T11:00:00.000Z')).toBe(0);
  });

  it('calcula o fim que a duração escolhida produz', () => {
    expect(endFromDuration('2026-12-09T10:00:00.000Z', 40).toISOString()).toBe(
      '2026-12-09T10:40:00.000Z',
    );
  });

  it('só deixa ajustar enquanto o atendimento ainda está de pé', () => {
    expect(canAdjustDuration('scheduled')).toBe(true);
    expect(canAdjustDuration('confirmed')).toBe(true);
    expect(canAdjustDuration('in_progress')).toBe(true);
    expect(canAdjustDuration('completed')).toBe(false);
    expect(canAdjustDuration('cancelled')).toBe(false);
    expect(canAdjustDuration('no_show')).toBe(false);
  });
});
