/**
 * Nome do PDF: "CT-2027-048 - Noiva Luciana Aguiar - 09-01-2027.pdf".
 *
 * É o nome que a cliente vê ao baixar e o título do documento na ZapSign, então ele
 * carrega o que identifica o contrato na conversa: número, de quem é e quando é o evento.
 * Acentos saem e só sobram letras, números, espaço, ponto e hífen — nome de arquivo
 * precisa atravessar Content-Disposition, Windows e a API da ZapSign sem susto.
 */

function clean(s: string | null | undefined, fallback: string): string {
  const cleaned = (s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 .-]/g, ' ')
    .replace(/-{2,}/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 0 ? cleaned : fallback;
}

export function contractFileName(
  code: string,
  kind: 'noiva' | 'debutante',
  personName: string,
  eventDate: string,
): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(eventDate);
  const date = m ? `${m[3]}-${m[2]}-${m[1]}` : clean(eventDate, 'sem data');
  const who = kind === 'noiva' ? 'Noiva' : 'Debutante';
  return `${clean(code, 'Contrato')} - ${who} ${clean(personName, 'sem nome')} - ${date}.pdf`;
}
