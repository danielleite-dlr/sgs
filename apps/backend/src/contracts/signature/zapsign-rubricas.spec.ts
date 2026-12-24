import type { SignatureSpot } from '../acceptance/pdf/pdf-rich-text';
import { rubricasFromSpots, RUBRICA_SIZE_X, RUBRICA_SIZE_Y } from './zapsign-rubricas';

const A4 = { pageWidth: 595.28, pageHeight: 841.89 };

function spot(over: Partial<SignatureSpot> = {}): SignatureSpot {
  return {
    party: 'contractor',
    page: 2,
    x: 56.7,
    baselineY: 700,
    lineWidth: 200,
    ...A4,
    ...over,
  };
}

describe('rubricasFromSpots', () => {
  it('converte ponto do PDF em porcentagem com origem embaixo e página 0-based', () => {
    const [r] = rubricasFromSpots([spot()], { contractor: 'tok-1' });
    expect(r.page).toBe(1);
    expect(r.signer_token).toBe('tok-1');
    expect(r.relative_size_x).toBe(RUBRICA_SIZE_X);
    expect(r.relative_size_y).toBe(RUBRICA_SIZE_Y);
    // centro da linha: 56,7 + 100 = 156,7 pt => 26,32% ; menos metade da largura
    expect(r.relative_position_left).toBeCloseTo(26.32 - RUBRICA_SIZE_X / 2, 1);
    // a linha está a 700 pt do topo, ou seja, 141,89 pt do pé da página
    expect(r.relative_position_bottom).toBeCloseTo(((841.89 - 700 + 2) / 841.89) * 100, 1);
  });

  it('não deixa a assinatura sair da página', () => {
    const [r] = rubricasFromSpots(
      [spot({ x: 560, lineWidth: 30, baselineY: 10 })],
      { contractor: 'tok-1' },
    );
    expect(r.relative_position_left + r.relative_size_x).toBeLessThanOrEqual(100);
    expect(r.relative_position_bottom + r.relative_size_y).toBeLessThanOrEqual(100);
  });

  it('pula quem não tem token e mantém a ordem dos que têm', () => {
    const rs = rubricasFromSpots(
      [spot({ party: 'contractor' }), spot({ party: 'studio', x: 338 })],
      { studio: 'tok-studio' },
    );
    expect(rs).toHaveLength(1);
    expect(rs[0].signer_token).toBe('tok-studio');
  });

  it('sem assinaturas no PDF, nenhuma rubrica', () => {
    expect(rubricasFromSpots([], { contractor: 'tok-1' })).toEqual([]);
  });
});
