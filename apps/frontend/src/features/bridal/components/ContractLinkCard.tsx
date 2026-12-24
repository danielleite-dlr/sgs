import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ContractReadinessQuery,
  ContractSignatureQuery,
  GenerateContractSignatureLinkMutation,
  type ContractMissingField,
  type ContractReadinessResult,
  type ContractData,
  type ContractSignatureResult,
  type GenerateContractSignatureLinkResult,
} from '../api/contracts.api';
import { ContractSignatureLinks } from './ContractSignatureLinks';
import { useHasAccess } from '@/features/access/access-hooks';
import { useHasPermission } from '@/features/operations/operations-permissions';
import { contractErrorMessage, formatDateTime } from '../lib/contract-labels';
import { contractorFieldsFor } from '../lib/contractor-fields';
import { CompleteContractorDialog } from './CompleteContractorDialog';
import { MarkSignedDialog } from './MarkSignedDialog';

/** Contrato fechado — por qualquer um dos caminhos — tem o mesmo destaque. */
const SIGNED_CLASS =
  'flex flex-wrap items-center gap-xs rounded-md bg-success-50 p-sm text-base font-semibold text-success-700';

function MissingAction({
  field,
  groupId,
  onEditContract,
}: {
  field: ContractMissingField;
  groupId: string;
  onEditContract?: () => void;
}) {
  const cls = 'underline text-primary';
  const canOpenContracts = useHasAccess('contratos');
  switch (field.target) {
    // Dados da cliente: resolvidos de uma vez pelo botão "Completar dados da contratante" (UX-13).
    case 'group':
      return (
        <Link className={cls} to={`/noivas/${field.targetId ?? groupId}`}>
          Editar grupo
        </Link>
      );
    case 'settings':
      // Fase 10: o link para Contratos só aparece com o item ligado.
      if (!canOpenContracts) return null;
      return (
        <Link className={cls} to="/contratos?aba=configuracoes">
          Abrir configurações
        </Link>
      );
    case 'contract':
      return onEditContract ? (
        <button type="button" className={cls} onClick={onEditContract}>
          Editar contrato
        </button>
      ) : null;
    default:
      return null;
  }
}

export function ContractLinkCard({
  contract,
  canWrite,
  onEditContract,
}: {
  contract: ContractData;
  canWrite: boolean;
  onEditContract?: () => void;
}) {
  const [generate, { loading }] = useMutation<GenerateContractSignatureLinkResult>(
    GenerateContractSignatureLinkMutation,
  );
  const [error, setError] = useState('');
  // Fase 16: o contrato passa a valer pela assinatura na ZapSign. O último envio vem do
  // servidor, para os links continuarem à mão depois de recarregar a página.
  const signatureQuery = useQuery<ContractSignatureResult>(ContractSignatureQuery, {
    variables: { contractId: contract.id },
    fetchPolicy: 'cache-and-network',
  });
  const signature = signatureQuery.data?.contractSignature ?? null;
  const [markOpen, setMarkOpen] = useState(false);

  const a = contract.acceptance;
  const accepted = a != null;
  // Assinado fora do sistema: não há prova eletrônica, mas o contrato está aceito.
  const signedOffline = contract.acceptanceSource === 'manual' && contract.acceptedAt != null;
  const staleAcceptance = contract.needsAcceptance && contract.acceptedVersion != null;
  // Assinatura eletrônica concluída. O webhook da ZapSign grava `acceptedAt` e a origem no
  // contrato, mas não cria linha em `acceptances` (isso é só do aceite pelo link próprio):
  // sem olhar o pedido, a tela dizia "Aguardando assinatura" em contrato já assinado.
  const signedByProvider = signature?.status === 'signed';
  // Processo encerrado: assinado por qualquer um dos três caminhos (ZapSign, aceite pelo
  // link próprio ou papel marcado na mão) e sem alteração depois. Contrato mexido depois
  // da assinatura volta a precisar de link novo, então aí os botões ficam.
  const signatureSettled = (signedByProvider || accepted || signedOffline) && !staleAcceptance;
  const lastSignedAt =
    contract.acceptedAt ??
    signature?.signers
      .map((x) => x.signedAt)
      .filter((d): d is string => d != null)
      .sort()
      .at(-1) ??
    null;
  const canGenerate =
    canWrite &&
    contract.status !== 'cancelled' &&
    !signatureSettled &&
    (contract.acceptance == null || contract.needsAcceptance);
  const readiness = useQuery<ContractReadinessResult>(ContractReadinessQuery, {
    variables: { id: contract.id },
    skip: !canGenerate,
    fetchPolicy: 'cache-and-network',
  });
  const missing = readiness.data?.contractReadiness.missing ?? [];
  const blocked = readiness.data ? !readiness.data.contractReadiness.ready : false;
  const canEditClient = useHasPermission('client.write');
  const [completeOpen, setCompleteOpen] = useState(false);
  const contractorClientId =
    missing.find((m) => m.target === 'client' && m.targetId)?.targetId ?? null;
  const canComplete =
    canEditClient && contractorClientId != null && contractorFieldsFor(missing).length > 0;

  async function onGenerate() {
    setError('');
    try {
      const res = await generate({ variables: { contractId: contract.id } });
      const payload = res.data?.generateContractSignatureLink;
      if (payload?.errors.length) {
        setError(contractErrorMessage(payload.errors[0]));
        return;
      }
      if (payload?.request) {
        await signatureQuery.refetch();
        toast.success('Contrato enviado para assinatura. Copie o link da cliente abaixo.');
      }
    } catch {
      setError('Não foi possível enviar para assinatura. Tente novamente.');
    }
  }

  return (
    <Card className="max-w-none" data-testid="contract-link-card">
      <CardHeader className="pb-sm">
        <CardTitle className="text-base">Assinatura do contrato</CardTitle>
      </CardHeader>
      <CardContent className="space-y-sm text-sm">
        {signedByProvider ? (
          // Um status só: a lista abaixo não repete "Assinado pelas duas partes".
          <p data-testid="signature-signed-info" className={SIGNED_CLASS}>
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            {`Assinado pelas duas partes${
              lastSignedAt ? ` em ${formatDateTime(lastSignedAt)}` : ''
            }${signature ? ` · versão ${signature.version}` : ''}`}
          </p>
        ) : accepted ? (
          <p data-testid="acceptance-info" className={SIGNED_CLASS}>
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            {`Aceito em ${formatDateTime(a.acceptedAt)} por ${a.acceptedName} · CPF ${
              a.acceptedCpfMasked
            } · IP ${a.ip} · versão ${a.version}`}
          </p>
        ) : signedOffline ? (
          // Papel assinado fora do sistema vale como contrato fechado: mesmo destaque dos
          // outros dois caminhos, e sem botão de link, que ali não resolve nada.
          <p data-testid="signed-offline-info" className={SIGNED_CLASS}>
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            {`Assinado fora do sistema em ${formatDateTime(contract.acceptedAt!)}${
              contract.manualSignatureNote ? ` · ${contract.manualSignatureNote}` : ''
            }`}
          </p>
        ) : contract.status === 'draft' ? (
          <p className="text-neutral-700">
            Rascunho — gere o link para a cliente assinar.
          </p>
        ) : (
          <p className="text-neutral-700">Aguardando assinatura</p>
        )}

        {staleAcceptance && (
          <p role="status" className="text-warning-700">
            Contrato alterado depois do aceite — gere novo link.
          </p>
        )}

        {signature && <ContractSignatureLinks request={signature} />}

        {error && (
          <p role="alert" className="text-error-600">
            {error}
          </p>
        )}

        {canGenerate && (
          <div className="flex flex-col items-start gap-sm" data-testid="contract-link-actions">
            {blocked && (
              <div className="w-full rounded-md bg-warning-50 p-sm" data-testid="contract-missing">
                <p className="font-semibold text-neutral-800">Para gerar o link falta:</p>
                <ul className="mt-xs space-y-xs">
                  {missing.map((m) => (
                    <li key={`${m.code}-${m.targetId ?? ''}`} className="flex flex-wrap gap-sm">
                      <span>{m.label}</span>
                      <MissingAction
                        field={m}
                        groupId={contract.groupId}
                        onEditContract={onEditContract}
                      />
                    </li>
                  ))}
                </ul>
                {canComplete && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-sm"
                    data-testid="contract-complete-contractor"
                    onClick={() => setCompleteOpen(true)}
                  >
                    Completar dados da contratante
                  </Button>
                )}
              </div>
            )}
            <Button
              type="button"
              size="sm"
              disabled={loading || blocked}
              data-testid="contract-generate-link"
              onClick={() => void onGenerate()}
            >
              {signature ? 'Gerar novo link de assinatura' : 'Gerar link de assinatura'}
            </Button>
            {/* Contrato assinado no papel: o link não resolve, só a marcação. */}
            {!accepted && !signedOffline && (
              <button
                type="button"
                className="text-sm underline text-primary"
                data-testid="contract-mark-signed"
                onClick={() => setMarkOpen(true)}
              >
                A cliente já assinou fora do sistema
              </button>
            )}
          </div>
        )}
        {canGenerate && (
          <MarkSignedDialog
            open={markOpen}
            onOpenChange={setMarkOpen}
            contractId={contract.id}
          />
        )}
        {canComplete && contractorClientId && (
          <CompleteContractorDialog
            open={completeOpen}
            onOpenChange={setCompleteOpen}
            contractId={contract.id}
            clientId={contractorClientId}
            missing={missing}
          />
        )}
      </CardContent>
    </Card>
  );
}
