/**
 * Regra das datas que a pessoa digita para um fato que já aconteceu — a assinatura em
 * papel, o pagamento recebido semanas atrás.
 *
 * O passado é aceito de propósito, e sem piso na criação do registro: a cliente assina ou
 * paga primeiro, e o sistema só fica sabendo depois. O que se recusa é o futuro, que não
 * aconteceu, e a data absurda, que na prática é erro de digitação no ano.
 *
 * Mora aqui, e não em cada caso, para a assinatura e o pagamento não divergirem com o
 * tempo: quem mexer no limite mexe num lugar só.
 */

/** Margem de um dia: o fuso do navegador pode estar à frente do servidor. */
export const BACKDATE_FUTURE_MARGIN_MS = 86_400_000;

/** Piso de 5 anos — não é regra de negócio, é rede contra erro de digitação no ano. */
export const BACKDATE_FLOOR_MS = 5 * 365 * 86_400_000;

export type BackdateProblem = 'invalid' | 'future' | 'too_old';

/** O que há de errado com a data, ou null se ela serve. */
export function backdateProblem(value: Date): BackdateProblem | null {
  const t = value.getTime();
  if (Number.isNaN(t)) return 'invalid';
  if (t > Date.now() + BACKDATE_FUTURE_MARGIN_MS) return 'future';
  if (t < Date.now() - BACKDATE_FLOOR_MS) return 'too_old';
  return null;
}

/** Mensagem comum do piso; o resto da redação é de cada caso. */
export const BACKDATE_TOO_OLD_MESSAGE =
  'Confira a data: ela está a mais de 5 anos no passado.';
