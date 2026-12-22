import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ContractZapSignData } from '../api/contracts.api';
import type { ZapSignDraft } from '../lib/zapsign-settings';

/**
 * Credencial da ZapSign (fase 16). O token digitado aqui sobe uma vez e não volta: a
 * conferência é pelos 4 últimos caracteres. Quem precisar trocar cola outro por cima.
 */
export function ZapSignSettingsCard({
  zapsign,
  draft,
  onChange,
  errors,
}: {
  zapsign: ContractZapSignData;
  draft: ZapSignDraft;
  onChange: (next: ZapSignDraft) => void;
  errors: Record<string, string>;
}) {
  const [copied, setCopied] = useState('');

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied('');
    }
  }

  return (
    <Card data-testid="zapsign-settings">
      <CardHeader>
        <CardTitle className="text-base">Assinatura eletrônica (ZapSign)</CardTitle>
        <p className="text-xs text-neutral-600">
          Com o token configurado, o contrato é enviado para a ZapSign pelo botão “Gerar link
          de assinatura”, e os links da cliente e do studio aparecem na tela do contrato.
        </p>
      </CardHeader>
      <CardContent className="space-y-sm">
        <p className="text-sm text-neutral-700" data-testid="zapsign-state">
          {zapsign.configured
            ? `Token configurado (termina em ${zapsign.tokenLast4}).`
            : 'Nenhum token configurado ainda.'}
        </p>

        <div>
          <Label htmlFor="zapsign-token" className="text-xs font-semibold text-neutral-700">
            {zapsign.configured ? 'Trocar o token' : 'Token da API'}
          </Label>
          <Input
            id="zapsign-token"
            className="mt-xs"
            type="password"
            autoComplete="off"
            placeholder={zapsign.configured ? 'Cole um token novo para substituir' : 'Cole o token aqui'}
            value={draft.apiToken}
            disabled={draft.clearToken}
            aria-invalid={errors['zapsign.apiToken'] ? true : undefined}
            onChange={(e) => onChange({ ...draft, apiToken: e.target.value })}
          />
          <p className="mt-xs text-xs text-neutral-600">
            No painel da ZapSign: Configurações &gt; Integrações &gt; API ZapSign.
          </p>
          {errors['zapsign.apiToken'] && (
            <p role="alert" className="mt-xs text-xs text-error-600">
              {errors['zapsign.apiToken']}
            </p>
          )}
          {zapsign.configured && (
            <label className="mt-xs flex items-center gap-xs text-xs text-neutral-700">
              <input
                type="checkbox"
                data-testid="zapsign-clear"
                checked={draft.clearToken}
                onChange={(e) =>
                  onChange({ ...draft, clearToken: e.target.checked, apiToken: '' })
                }
              />
              Apagar o token e desligar a integração
            </label>
          )}
        </div>

        <label className="flex items-center gap-xs text-sm text-neutral-700">
          <input
            type="checkbox"
            data-testid="zapsign-sandbox"
            checked={draft.sandbox}
            onChange={(e) => onChange({ ...draft, sandbox: e.target.checked })}
          />
          Usar o ambiente de teste da ZapSign
        </label>
        {draft.sandbox && (
          <p className="rounded-md bg-warning-50 p-sm text-xs text-warning-800">
            No ambiente de teste nada do que for assinado tem valor jurídico. Desmarque
            quando estiver com o token da conta de verdade.
          </p>
        )}

        <div className="grid grid-cols-1 gap-sm sm:grid-cols-2">
          <div>
            <Label htmlFor="zapsign-signer-name" className="text-xs font-semibold text-neutral-700">
              Quem assina pelo studio
            </Label>
            <Input
              id="zapsign-signer-name"
              className="mt-xs"
              value={draft.signerName}
              onChange={(e) => onChange({ ...draft, signerName: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="zapsign-signer-email" className="text-xs font-semibold text-neutral-700">
              E-mail de quem assina
            </Label>
            <Input
              id="zapsign-signer-email"
              className="mt-xs"
              inputMode="email"
              autoComplete="off"
              value={draft.signerEmail}
              aria-invalid={errors['zapsign.signerEmail'] ? true : undefined}
              onChange={(e) => onChange({ ...draft, signerEmail: e.target.value })}
            />
            {errors['zapsign.signerEmail'] && (
              <p role="alert" className="mt-xs text-xs text-error-600">
                {errors['zapsign.signerEmail']}
              </p>
            )}
          </div>
        </div>

        {zapsign.webhookUrl && zapsign.webhookHeader && (
          <div className="rounded-md border border-neutral-200 p-sm" data-testid="zapsign-webhook">
            <p className="text-xs font-semibold text-neutral-700">
              Para o sistema saber quando a cliente assinar
            </p>
            <p className="mt-xs text-xs text-neutral-600">
              No painel da ZapSign, em Webhooks, cadastre esta URL e este cabeçalho. Sem
              isso os links funcionam, mas o contrato não se marca como assinado sozinho.
            </p>
            {[
              { label: 'URL', value: zapsign.webhookUrl },
              { label: 'Cabeçalho', value: zapsign.webhookHeader },
            ].map(({ label, value }) => (
              <div key={label} className="mt-xs flex items-center gap-sm">
                <code className="flex-1 select-all truncate rounded-md bg-neutral-50 px-sm py-xs text-xs">
                  {value}
                </code>
                <button
                  type="button"
                  className="text-xs underline text-primary"
                  onClick={() => void copy(value, label)}
                >
                  {copied === label ? 'copiado' : 'copiar'}
                </button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
