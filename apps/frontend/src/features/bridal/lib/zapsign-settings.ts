import type { ContractZapSignData } from '../api/contracts.api';

/**
 * Formulário da credencial da ZapSign (fase 16). Fica fora do componente porque o token
 * só sobe — nunca volta do servidor — e a comparação com o que está gravado é o que
 * decide o que mandar.
 */
export interface ZapSignDraft {
  apiToken: string;
  clearToken: boolean;
  sandbox: boolean;
  signerName: string;
  signerEmail: string;
}

export function zapsignDraftFrom(z: ContractZapSignData): ZapSignDraft {
  return {
    apiToken: '',
    clearToken: false,
    sandbox: z.sandbox,
    signerName: z.signerName,
    signerEmail: z.signerEmail,
  };
}

/** Só o que mudou vai ao backend; null quando nada mudou. */
export function zapsignPatch(
  draft: ZapSignDraft,
  current: ContractZapSignData,
): Record<string, unknown> | null {
  const patch: Record<string, unknown> = {};
  if (draft.clearToken) patch.apiToken = '';
  else if (draft.apiToken.trim()) patch.apiToken = draft.apiToken.trim();
  if (draft.sandbox !== current.sandbox) patch.sandbox = draft.sandbox;
  if (draft.signerName !== current.signerName) patch.signerName = draft.signerName;
  if (draft.signerEmail !== current.signerEmail) patch.signerEmail = draft.signerEmail;
  return Object.keys(patch).length > 0 ? patch : null;
}
