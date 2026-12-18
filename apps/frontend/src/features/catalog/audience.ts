/**
 * Público do item do catálogo (quick 261217-pub): para quem o pacote ou o serviço é
 * vendido. null = não definido, que é como está tudo que foi cadastrado antes do campo.
 */
export const AUDIENCES = ['noiva', 'debutante', 'social'] as const;

export type Audience = (typeof AUDIENCES)[number];

export const AUDIENCE_LABEL: Record<Audience, string> = {
  noiva: 'Noiva',
  debutante: 'Debutante',
  social: 'Social',
};

/** Valor do <Select> para "sem público definido" (Radix não aceita item com value vazio). */
export const NO_AUDIENCE = '__none__';

/** Valor do filtro que não filtra nada. */
export const ALL_AUDIENCES = '__all__';

export function audienceLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  return AUDIENCE_LABEL[value as Audience] ?? value;
}

/**
 * Casa uma linha com o filtro escolhido.
 * - ALL_AUDIENCES: passa tudo.
 * - NO_AUDIENCE: só os sem público definido.
 */
export function matchesAudience(value: string | null | undefined, filter: string): boolean {
  if (filter === ALL_AUDIENCES) return true;
  if (filter === NO_AUDIENCE) return !value;
  return value === filter;
}
