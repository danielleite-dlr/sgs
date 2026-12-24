import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type {
  ContractSignatureData,
  ContractSignatureSignerData,
} from '../api/contracts.api';
import { formatDateTime } from '../lib/contract-labels';

const PARTY_LABEL: Record<ContractSignatureSignerData['party'], string> = {
  contractor: 'Cliente',
  studio: 'Studio',
};

const SIGNER_STATUS: Record<string, string> = {
  new: 'ainda não abriu',
  'link-opened': 'abriu o link',
  signed: 'assinou',
};

const REQUEST_STATUS: Record<string, string> = {
  pending: 'Aguardando assinatura',
  signed: 'Assinado pelas duas partes',
  refused: 'Recusado',
  cancelled: 'Cancelado',
};

function signerStatusLabel(s: ContractSignatureSignerData): string {
  if (s.status === 'signed' && s.signedAt) return `assinou em ${formatDateTime(s.signedAt)}`;
  return SIGNER_STATUS[s.status] ?? s.status;
}

/**
 * Um signatário: o link de assinatura com o botão de copiar ao lado enquanto falta
 * assinar. Com o documento fechado o link não serve mais a ninguém (`hideLink`) e a linha
 * vira só o registro de quem assinou e quando.
 */
function SignerRow({
  signer,
  hideLink,
}: {
  signer: ContractSignatureSignerData;
  hideLink: boolean;
}) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(signer.signUrl);
      toast.success(`Link da ${PARTY_LABEL[signer.party].toLowerCase()} copiado.`);
    } catch {
      toast.error('Não foi possível copiar. Selecione o link e copie à mão.');
    }
  }

  return (
    <div
      className="rounded-md border border-neutral-200 p-sm"
      data-testid={`signature-signer-${signer.party}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-xs">
        <p className="text-sm font-semibold text-neutral-800">
          {PARTY_LABEL[signer.party]} · {signer.name}
        </p>
        <p className="text-xs text-neutral-600" data-testid={`signature-status-${signer.party}`}>
          {signerStatusLabel(signer)}
        </p>
      </div>
      {!hideLink && (
        <div className="mt-xs flex items-center gap-sm">
          <code className="flex-1 select-all truncate rounded-md border border-neutral-200 bg-neutral-50 px-sm py-xs text-xs">
            {signer.signUrl}
          </code>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copy()}
            data-testid={`signature-copy-${signer.party}`}
          >
            <Copy className="mr-xs h-4 w-4" aria-hidden="true" />
            Copiar
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Links de assinatura do último envio à ZapSign (fase 16).
 *
 * O aviso de teste aparece sempre que o envio foi em sandbox: ali a assinatura não tem
 * valor nenhum, e isso não pode depender de a pessoa lembrar em que ambiente está.
 */
export function ContractSignatureLinks({ request }: { request: ContractSignatureData }) {
  // Assinado pelas duas partes: quem mostra o estado é o card, numa linha só, e o link de
  // assinatura sai da tela — ninguém mais tem o que assinar ali.
  const done = request.status === 'signed';
  return (
    <div className="space-y-sm" data-testid="contract-signature-links">
      {request.sandbox && (
        <p
          className="rounded-md bg-warning-50 p-sm text-sm text-warning-800"
          data-testid="signature-sandbox-warning"
        >
          <span className="font-semibold">Ambiente de teste da ZapSign.</span> O que for
          assinado aqui não vale como contrato. Para valer, troque o token em Contratos &gt;
          Configurações pelo da sua conta de verdade e gere o link de novo.
        </p>
      )}
      {!done && (
        <p className="text-sm text-neutral-700">
          {REQUEST_STATUS[request.status] ?? request.status} · versão {request.version} ·
          enviado em {formatDateTime(request.createdAt)}
        </p>
      )}
      {request.refusedReason && (
        <p className="text-sm text-error-600" data-testid="signature-refused">
          {request.refusedReason}
        </p>
      )}
      {request.signers.map((s) => (
        <SignerRow key={s.party} signer={s} hideLink={done} />
      ))}
    </div>
  );
}
