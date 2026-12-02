/** Minúsculas e sem acento: "maquiagem" encontra "Maquiágem", "penteado" encontra "PENTEADO". */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Todas as palavras digitadas precisam aparecer no rótulo, em qualquer ordem. */
export function matchesSearch(label: string, search: string): boolean {
  const words = normalizeSearch(search).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalizeSearch(label);
  return words.every((w) => haystack.includes(w));
}

const onlyDigits = (s: string | null | undefined) => (s ?? '').replace(/\D/g, '');

/**
 * Busca de listas por nome e telefone.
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
  const qDigits = onlyDigits(q);
  if (qDigits.length >= 3 && /^[\d\s()+.-]+$/.test(q)) {
    if (phones.some((p) => onlyDigits(p).includes(qDigits))) return true;
  }
  const hay = normalizeSearch(texts.filter(Boolean).join(' '));
  return q.split(/\s+/).every((w) => hay.includes(w));
}
