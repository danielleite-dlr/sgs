/**
 * Público do item do catálogo (quick 261217-pub): para quem o pacote ou o serviço é
 * vendido. Null é "não definido" — é o estado de tudo que já existia antes do campo,
 * e o filtro das listas sabe mostrar esses à parte.
 */
export const AUDIENCES = ['noiva', 'debutante', 'social'] as const;

export type Audience = (typeof AUDIENCES)[number];

export type AudienceResult =
  | { ok: true; value: Audience | null }
  | { ok: false; error: { code: string; message: string; field: string } };

/**
 * Normaliza o público vindo do GraphQL.
 * - `undefined` → inalterado (quem chama decide não gravar).
 * - `null` ou '' → limpa (volta a "não definido").
 * - valor fora da lista → erro de usuário, em pt-BR.
 */
export function normalizeAudience(value: string | null | undefined): AudienceResult {
  if (value === null || value === undefined) return { ok: true, value: null };
  const v = value.trim().toLowerCase();
  if (v === '') return { ok: true, value: null };
  if ((AUDIENCES as readonly string[]).includes(v)) {
    return { ok: true, value: v as Audience };
  }
  return {
    ok: false,
    error: {
      code: 'INVALID_AUDIENCE',
      message: 'Público inválido. Use noiva, debutante ou social.',
      field: 'audience',
    },
  };
}
