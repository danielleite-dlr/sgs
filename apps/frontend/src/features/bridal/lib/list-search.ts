import { normalizeSearch } from '@/lib/search-text';

const digits = (s: string | null | undefined) => (s ?? '').replace(/\D/g, '');

/**
 * Busca das listas de noivas/contratos.
 * - Telefone: se o termo for só número/máscara (≥3 dígitos), procura nos telefones ignorando a máscara.
 * - Texto: sem acento/maiúsculas; todas as palavras precisam aparecer em algum dos textos.
 */
export function matchesNameOrPhone(
  texts: Array<string | null | undefined>,
  phones: Array<string | null | undefined>,
  search: string,
): boolean {
  const q = normalizeSearch(search);
  if (!q) return true;
  const qDigits = digits(q);
  if (qDigits.length >= 3 && /^[\d\s()+.-]+$/.test(q)) {
    if (phones.some((p) => digits(p).includes(qDigits))) return true;
  }
  const hay = normalizeSearch(texts.filter(Boolean).join(' '));
  return q.split(/\s+/).every((w) => hay.includes(w));
}
