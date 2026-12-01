/**
 * Token da extensão do WhatsApp Web: `sgsx_<org sem hífens>_<segredo base64url de 32 bytes>`.
 * A org vai no próprio token para a busca rodar já dentro do tenant (RLS); só o hash
 * SHA-256 do token inteiro fica no banco.
 */
import { createHash, randomBytes } from 'node:crypto';

const RE = /^sgsx_([0-9a-f]{32})_([A-Za-z0-9_-]{43})$/;

export interface ParsedExtensionToken {
  orgId: string;
  hash: string;
}

export function hashExtensionToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function newExtensionToken(orgId: string): { token: string; hash: string; prefix: string } {
  const org = orgId.replace(/-/g, '').toLowerCase();
  const secret = randomBytes(32).toString('base64url');
  const token = `sgsx_${org}_${secret}`;
  return { token, hash: hashExtensionToken(token), prefix: secret.slice(0, 6) };
}

/** null quando o formato não bate (o chamador responde 401 sem dizer o motivo). */
export function parseExtensionToken(raw: unknown): ParsedExtensionToken | null {
  if (typeof raw !== 'string') return null;
  const token = raw.trim();
  const m = RE.exec(token);
  if (!m) return null;
  const h = m[1];
  const orgId = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  return { orgId, hash: hashExtensionToken(token) };
}

/** Lê `Authorization: Bearer <token>` (ou o cabeçalho `x-sgs-token`). */
export function tokenFromHeaders(headers: Record<string, unknown>): string | null {
  const auth = headers['authorization'];
  if (typeof auth === 'string' && /^Bearer\s+/i.test(auth)) return auth.replace(/^Bearer\s+/i, '');
  const alt = headers['x-sgs-token'];
  return typeof alt === 'string' ? alt : null;
}
