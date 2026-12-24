import type { SignatureSpot } from '../acceptance/pdf/pdf-rich-text';

/**
 * Uma rubrica da ZapSign: onde carimbar a assinatura de um signatário, em porcentagem da
 * página, com origem no canto inferior esquerdo (documentação "Opcional: posicionar
 * assinaturas").
 */
export interface ZapSignRubrica {
  page: number;
  relative_position_bottom: number;
  relative_position_left: number;
  relative_size_x: number;
  relative_size_y: number;
  signer_token: string;
}

/** Tamanho recomendado pela ZapSign para A4 vertical, em % da página. */
export const RUBRICA_SIZE_X = 19.55;
export const RUBRICA_SIZE_Y = 9.42;

/** Folga acima da linha, para a assinatura não encostar no traço. */
const GAP_PT = 2;

const round2 = (v: number): number => Math.round(v * 100) / 100;
const clamp = (v: number, max: number): number => Math.min(Math.max(v, 0), max);

/**
 * Converte o que o renderizador reservou no PDF nas rubricas que a ZapSign entende.
 *
 * O PDF conta o eixo vertical de cima para baixo e em pontos; a ZapSign conta de baixo
 * para cima e em porcentagem. A assinatura fica centrada sobre a linha e apoiada nela.
 * Signatário sem token (não voltou na criação) é pulado — melhor nenhuma rubrica do que
 * uma rubrica na pessoa errada.
 */
export function rubricasFromSpots(
  spots: SignatureSpot[],
  tokenByParty: Partial<Record<SignatureSpot['party'], string>>,
): ZapSignRubrica[] {
  const out: ZapSignRubrica[] = [];
  for (const s of spots) {
    const token = tokenByParty[s.party];
    if (!token || s.pageWidth <= 0 || s.pageHeight <= 0) continue;
    const centerPct = ((s.x + s.lineWidth / 2) / s.pageWidth) * 100;
    const left = clamp(centerPct - RUBRICA_SIZE_X / 2, 100 - RUBRICA_SIZE_X);
    const bottom = clamp(
      ((s.pageHeight - s.baselineY + GAP_PT) / s.pageHeight) * 100,
      100 - RUBRICA_SIZE_Y,
    );
    out.push({
      page: s.page - 1, // a ZapSign conta a partir de 0
      relative_position_bottom: round2(bottom),
      relative_position_left: round2(left),
      relative_size_x: RUBRICA_SIZE_X,
      relative_size_y: RUBRICA_SIZE_Y,
      signer_token: token,
    });
  }
  return out;
}
