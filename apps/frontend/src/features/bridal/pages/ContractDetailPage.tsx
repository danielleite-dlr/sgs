import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useApolloClient, useQuery } from '@apollo/client';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrencyDisplay } from '@/features/catalog/utils/currency-mask';
import { paymentMethodLabel } from '@/features/operations/lib/operations-labels';
import { useBridalPermission, useCanWriteContract } from '../bridal-permissions';
import {
  ContractPdfQuery,
  ContractQuery,
  ContractSignedDocumentQuery,
  type ContractPdfResult,
  type ContractResult,
  type ContractSignedDocumentResult,
} from '../api/contracts.api';
import {
  CONTRACT_STATUS_LABEL,
  PAYMENT_KIND_LABEL,
  PAYMENT_MODE_LABEL,
  installmentStateLabel,
  derivedBadges,
  formatDateOnly,
  formatDateTime,
} from '../lib/contract-labels';
import { CancelContractDialog } from '../components/CancelContractDialog';
import { ContractFormDialog } from '../components/ContractFormDialog';
import { ContractLinkCard } from '../components/ContractLinkCard';
import { base64ToBlob } from '../lib/contract-preview';
import { ContractPaymentDialog } from '../components/ContractPaymentDialog';
import { ContractTextView } from '../components/ContractTextView';
import { ReverseContractPaymentDialog } from '../components/ReverseContractPaymentDialog';

const brl = (v: string) => `R$ ${formatCurrencyDisplay(v)}`;

function installmentBadgeVariant(label: string) {
  return label === 'Vencida'
    ? 'destructive'
    : label === 'Paga'
      ? 'success'
      : label === 'Parcial'
        ? 'warning'
        : 'outline';
}

/** Par rótulo/valor dos cartões do celular (UX-12); valor em R$ nunca quebra linha. */
function CardRow({ label, children, money }: { label: string; children: ReactNode; money?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-sm">
      <dt className="text-xs text-neutral-500">{label}</dt>
      <dd className={money ? 'whitespace-nowrap text-right' : 'text-right'}>{children}</dd>
    </div>
  );
}

export function ContractDetailPage() {
  const { id } = useParams<{ id: string }>();
  const canRead = useBridalPermission('contract.read');
  const canWrite = useCanWriteContract();
  const canPay = useBridalPermission('contract.payment');
  const canCancel = useBridalPermission('contract.cancel');
  const client = useApolloClient();

  const { data, loading, error } = useQuery<ContractResult>(ContractQuery, {
    variables: { id },
    skip: !id || !canRead,
  });

  // Via assinada pelas duas partes (ZapSign). `acceptanceSource` vira 'zapsign' no webhook,
  // quando o documento fecha — é o que evita pedir o PDF inteiro em todo contrato aberto.
  const signedByProvider =
    data?.contract?.acceptanceSource === 'zapsign' && data?.contract?.acceptedAt != null;
  const signedDocQuery = useQuery<ContractSignedDocumentResult>(ContractSignedDocumentQuery, {
    variables: { contractId: id },
    skip: !id || !canRead || !signedByProvider,
  });
  const signedDoc = signedDocQuery.data?.contractSignedDocument ?? null;
  const signedUrl = useMemo(
    () =>
      signedDoc
        ? URL.createObjectURL(base64ToBlob(signedDoc.base64, 'application/pdf'))
        : null,
    [signedDoc],
  );
  useEffect(
    () => () => {
      if (signedUrl) URL.revokeObjectURL(signedUrl);
    },
    [signedUrl],
  );

  // Sem via da ZapSign, o card mostra o contrato do próprio sistema — com papel timbrado,
  // como ele sai impresso. Vale para o que aguarda assinatura e para o que foi assinado no
  // papel: o documento é o mesmo, muda o selo (quick 261224-doc).
  const pdfQuery = useQuery<ContractPdfResult>(ContractPdfQuery, {
    variables: { id },
    // Com via da ZapSign é ela que aparece; se a busca falhar e não vier arquivo, o
    // documento do sistema entra no lugar, para o card nunca ficar sem contrato.
    skip:
      !id ||
      !canRead ||
      (signedByProvider && (signedDocQuery.loading || signedDocQuery.data == null || signedDoc != null)),
  });
  const pdf = pdfQuery.data?.contractPdf ?? null;
  const pdfUrl = useMemo(
    () => (pdf ? URL.createObjectURL(base64ToBlob(pdf.base64, 'application/pdf')) : null),
    [pdf],
  );
  useEffect(
    () => () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    },
    [pdfUrl],
  );

  const [payOpen, setPayOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reverseId, setReverseId] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const breadcrumbs = [{ label: 'Contratos', to: '/contratos' }, { label: 'Contrato' }];

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Contrato" breadcrumbs={breadcrumbs} />
        <p className="text-sm text-neutral-600">Você não tem acesso aos contratos.</p>
      </div>
    );
  }
  if (loading) {
    return (
      <div data-contract-id={id}>
        <PageHeader title="Contrato" breadcrumbs={breadcrumbs} />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  const c = data?.contract;
  if (error || !c) {
    return (
      <div>
        <PageHeader title="Contrato" breadcrumbs={breadcrumbs} />
        <p className="text-sm text-error-600">Contrato não encontrado.</p>
      </div>
    );
  }

  const cancelled = c.status === 'cancelled';
  const signedOffline = c.acceptanceSource === 'manual' && c.acceptedAt != null;
  // O texto da versão continua à mão, recolhido: é ele que casa com o SHA-256 gravado.
  const textoDaVersao = (
    <details className="mt-sm">
      <summary className="cursor-pointer text-sm text-neutral-600">
        Ver o texto da versão {c.currentVersion} · SHA-256 {c.currentTextSha256.slice(0, 12)}…
      </summary>
      <div className="mt-sm max-h-[32rem] overflow-y-auto pr-sm">
        <div className="max-w-[80ch]">
          <ContractTextView text={c.currentText} />
        </div>
      </div>
    </details>
  );
  // A ZapSign não cria linha em `acceptances`, mas grava `acceptedAt`/`acceptedVersion`:
  // o PDF do servidor já sai sem o carimbo de "documento não aceito".
  const hasAcceptance = c.acceptance != null || c.acceptedAt != null;

  async function downloadPdf() {
    setPdfBusy(true);
    try {
      const res = await client.query<ContractPdfResult>({
        query: ContractPdfQuery,
        variables: { id: c!.id },
        fetchPolicy: 'network-only',
      });
      const pdf = res.data.contractPdf;
      if (!pdf) {
        toast.error('O PDF do contrato não está disponível.');
        return;
      }
      const url = URL.createObjectURL(base64ToBlob(pdf.base64, 'application/pdf'));
      const a = document.createElement('a');
      a.href = url;
      a.download = pdf.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Não foi possível baixar o PDF. Tente novamente.');
    } finally {
      setPdfBusy(false);
    }
  }

  const canReverse = (p: { kind: string; reversed: boolean }) =>
    canCancel && p.kind === 'payment' && !p.reversed && !cancelled;

  const installmentName = (seq: number) =>
    c.paymentMode === 'a_vista'
      ? 'À VISTA'
      : c.paymentMode === 'sinal_parcelado'
        ? `SINAL ${seq}/${c.installments.length}`
        : 'SINAL';

  const dueText =
    c.daysToBalanceDue >= 0
      ? `faltam ${c.daysToBalanceDue} ${c.daysToBalanceDue === 1 ? 'dia' : 'dias'}`
      : `atrasado há ${-c.daysToBalanceDue} ${c.daysToBalanceDue === -1 ? 'dia' : 'dias'}`;

  return (
    <div className="flex flex-col gap-lg" data-contract-id={id}>
      <PageHeader
        title={`Contrato ${c.code}`}
        breadcrumbs={[{ label: 'Contratos', to: '/contratos' }, { label: c.code }]}
        cta={
          <div className="flex flex-wrap gap-xs">
            {canPay && !cancelled && (
              <Button type="button" onClick={() => setPayOpen(true)}>
                Registrar pagamento
              </Button>
            )}
            {canWrite && !cancelled && (
              <Button type="button" variant="outline" onClick={() => setEditOpen(true)}>
                Editar
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={pdfBusy}
              onClick={() => void downloadPdf()}
            >
              {hasAcceptance ? 'Baixar PDF' : 'Baixar PDF (não aceito)'}
            </Button>
            {canCancel && !cancelled && (
              <Button type="button" variant="destructive" onClick={() => setCancelOpen(true)}>
                Cancelar contrato
              </Button>
            )}
          </div>
        }
      />

      <dl
        data-testid="contract-detail-sheet"
        className="grid grid-cols-2 gap-x-md gap-y-sm rounded-md border border-neutral-200 bg-white p-md sm:grid-cols-4"
      >
        <div>
          <dt className="text-overline uppercase text-neutral-500">Situação</dt>
          <dd className="flex flex-wrap items-center gap-xs text-body text-neutral-800">
            <Badge variant="outline">{CONTRACT_STATUS_LABEL[c.status] ?? c.status}</Badge>
            {derivedBadges(c).map((b) => (
              <Badge key={b.label} variant={b.tone}>
                {b.label}
              </Badge>
            ))}
          </dd>
        </div>
        <div>
          <dt className="text-overline uppercase text-neutral-500">
            {c.eventKind === 'debutante' ? 'Debutante' : 'Noiva'}
          </dt>
          <dd className="text-body text-neutral-800" data-testid="contract-detail-bride">
            {c.brideName}
          </dd>
        </div>
        {/* Na noiva, quem contrata é ela mesma; o campo só faz sentido com outra pessoa
            no contrato — o responsável da debutante, por exemplo (quick 261224-ctd). */}
        {c.contractorClientId !== c.brideClientId && (
          <div>
            <dt className="text-overline uppercase text-neutral-500">Contratante</dt>
            <dd className="text-body text-neutral-800" data-testid="contract-detail-contractor">
              {c.contractorName}
            </dd>
          </div>
        )}
        <div>
          <dt className="text-overline uppercase text-neutral-500">Data do evento</dt>
          <dd className="text-body tabular-nums text-neutral-800">{formatDateOnly(c.eventDate)}</dd>
        </div>
        <div>
          <dt className="text-overline uppercase text-neutral-500">Grupo</dt>
          <dd className="text-body text-neutral-800">
            <Link className="underline" to={`/noivas/${c.groupId}`}>
              {c.groupName}
            </Link>
          </dd>
        </div>
      </dl>

      {cancelled && (
        <p role="status" className="rounded-md bg-neutral-100 p-sm text-sm text-neutral-700">
          Cancelado{c.cancelledAt ? ` em ${formatDateTime(c.cancelledAt)}` : ''}
          {c.cancelledByParty ? ` (${c.cancelledByParty === 'client' ? 'pela noiva' : 'pelo estúdio'})` : ''}
          {c.cancelReason ? ` — ${c.cancelReason}` : ''}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-md lg:grid-cols-2">
        <Card className="max-w-none" data-testid="contract-values">
          <CardHeader className="pb-sm">
            <CardTitle className="text-base">Valores</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-xs text-sm">
              <div className="flex justify-between gap-sm">
                <dt>Itens</dt>
                <dd className="whitespace-nowrap">{brl(c.itemsTotal)}</dd>
              </div>
              <div className="flex justify-between gap-sm">
                <dt>Desconto{c.discountDescription ? ` (${c.discountDescription})` : ''}</dt>
                <dd className="whitespace-nowrap">- {brl(c.discountAmount)}</dd>
              </div>
              <div className="flex justify-between gap-sm font-semibold">
                <dt>Total</dt>
                <dd className="whitespace-nowrap" data-testid="contract-total">
                  {brl(c.totalAmount)}
                </dd>
              </div>
              <div className="flex justify-between gap-sm">
                <dt>Entrada</dt>
                <dd className="text-right">
                  <span className="whitespace-nowrap">{brl(c.depositPaid)}</span> de{' '}
                  <span className="whitespace-nowrap">{brl(c.depositAmount)}</span>
                  {Number(c.depositPending) > 0 && (
                    <span className="block whitespace-nowrap text-xs text-neutral-600">
                      pendente {brl(c.depositPending)}
                    </span>
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-sm">
                <dt>Pago</dt>
                <dd className="whitespace-nowrap" data-testid="contract-paid">
                  {brl(c.paid)}
                </dd>
              </div>
              <div className="flex justify-between gap-sm font-semibold">
                <dt>Saldo</dt>
                <dd className="whitespace-nowrap" data-testid="contract-balance">
                  {brl(c.balance)}
                </dd>
              </div>
              <div className="flex justify-between gap-sm">
                <dt>Quitar até</dt>
                <dd className="text-right" data-testid="contract-due">
                  {formatDateOnly(c.balanceDueDate)}
                  {!c.settled && !cancelled && ` (${dueText})`}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <ContractLinkCard
          contract={c}
          canWrite={canWrite}
          onEditContract={canWrite ? () => setEditOpen(true) : undefined}
        />
      </div>

      <Card className="max-w-none" data-testid="contract-installments">
        <CardHeader className="pb-sm">
          <CardTitle className="text-base">
            Forma de pagamento: {PAYMENT_MODE_LABEL[c.paymentMode] ?? c.paymentMode}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm" data-testid="contract-installments-table">
              <thead>
                <tr className="text-left text-xs text-neutral-500">
                  <th scope="col" className="w-[1%] whitespace-nowrap py-xs pr-md">Parcela</th>
                  <th scope="col" className="w-full">Vencimento</th>
                  <th scope="col" className="w-[1%] whitespace-nowrap px-md text-right">Valor</th>
                  <th scope="col" className="w-[1%] whitespace-nowrap px-md text-right">Pago</th>
                  <th scope="col" className="w-[1%] whitespace-nowrap">Situação</th>
                </tr>
              </thead>
              <tbody>
                {c.installments.map((i) => {
                  const label = installmentStateLabel(i);
                  return (
                    <tr key={i.seq} className="border-t border-neutral-100">
                      <td className="whitespace-nowrap py-xs pr-md">{installmentName(i.seq)}</td>
                      <td className="tabular-nums">{formatDateOnly(i.dueDate)}</td>
                      <td className="whitespace-nowrap px-md text-right tabular-nums">{brl(i.amount)}</td>
                      <td className="whitespace-nowrap px-md text-right tabular-nums">{brl(i.paidAmount)}</td>
                      <td className="whitespace-nowrap">
                        <Badge variant={installmentBadgeVariant(label)}>{label}</Badge>
                      </td>
                    </tr>
                  );
                })}
                {c.paymentMode !== 'a_vista' && (
                  <tr className="border-t border-neutral-100">
                    <td className="whitespace-nowrap py-xs pr-md">RESTANTE</td>
                    <td colSpan={4}>
                      até {c.balanceDueDaysBefore} dias antes do evento ({formatDateOnly(c.balanceDueDate)})
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <ul className="space-y-sm md:hidden" data-testid="contract-installments-cards">
            {c.installments.map((i) => {
              const label = installmentStateLabel(i);
              return (
                <li key={i.seq} className="rounded-md border border-neutral-200 p-sm text-sm">
                  <div className="mb-xs flex items-center justify-between gap-sm">
                    <span className="font-semibold">{installmentName(i.seq)}</span>
                    <Badge variant={installmentBadgeVariant(label)}>{label}</Badge>
                  </div>
                  <dl className="space-y-xs">
                    <CardRow label="Vencimento">{formatDateOnly(i.dueDate)}</CardRow>
                    <CardRow label="Valor" money>
                      <span className="whitespace-nowrap">{brl(i.amount)}</span>
                    </CardRow>
                    <CardRow label="Pago" money>
                      <span className="whitespace-nowrap">{brl(i.paidAmount)}</span>
                    </CardRow>
                  </dl>
                </li>
              );
            })}
            {c.paymentMode !== 'a_vista' && (
              <li className="rounded-md border border-neutral-200 p-sm text-sm">
                <span className="font-semibold">RESTANTE</span>
                <p className="text-neutral-700">
                  até {c.balanceDueDaysBefore} dias antes do evento ({formatDateOnly(c.balanceDueDate)})
                </p>
              </li>
            )}
          </ul>
          {Number(c.discountAmount) > 0 && c.discountDescription && (
            <p className="mt-sm text-xs text-neutral-600">Desconto: {c.discountDescription}</p>
          )}
        </CardContent>
      </Card>

      <Card className="max-w-none">
        <CardHeader className="pb-sm">
          <CardTitle className="text-base">Itens por pessoa</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm" data-testid="contract-items-table">
              <thead>
                <tr className="text-left text-xs text-neutral-500">
                  <th className="whitespace-nowrap py-xs pr-md">Pessoa</th>
                  <th className="w-full">Serviço</th>
                  <th className="w-[1%] whitespace-nowrap px-md text-right">Qtd.</th>
                  <th className="w-[1%] whitespace-nowrap px-md text-right">Preço unit.</th>
                  <th className="w-[1%] whitespace-nowrap text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {c.items.map((i) => (
                  <tr key={i.id} className="border-t border-neutral-100">
                    <td className="whitespace-nowrap py-xs pr-md">{i.personName}</td>
                    <td>{i.description}</td>
                    <td className="px-md text-right tabular-nums">{i.quantity}</td>
                    <td className="whitespace-nowrap px-md text-right tabular-nums">{brl(i.unitPrice)}</td>
                    <td className="whitespace-nowrap text-right tabular-nums">{brl(i.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-sm md:hidden" data-testid="contract-items-cards">
            {c.items.map((i) => (
              <li key={i.id} className="rounded-md border border-neutral-200 p-sm text-sm">
                <p className="font-semibold">{i.personName}</p>
                <p className="mb-xs text-neutral-700">{i.description}</p>
                <dl className="space-y-xs">
                  <CardRow label="Qtd.">{i.quantity}</CardRow>
                  <CardRow label="Preço unit." money>
                    <span className="whitespace-nowrap">{brl(i.unitPrice)}</span>
                  </CardRow>
                  <CardRow label="Total" money>
                    <span className="whitespace-nowrap font-semibold">{brl(i.total)}</span>
                  </CardRow>
                </dl>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card className="max-w-none">
        <CardHeader className="pb-sm">
          <CardTitle className="text-base">Pagamentos</CardTitle>
        </CardHeader>
        <CardContent>
          {c.payments.length === 0 ? (
            <p className="text-sm text-neutral-600">Nenhum pagamento registrado.</p>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm" data-testid="contract-payments">
                  <thead>
                    <tr className="text-left text-xs text-neutral-500">
                      <th className="w-[1%] whitespace-nowrap py-xs pr-md">Data</th>
                      <th className="w-[1%] whitespace-nowrap pr-md">Tipo</th>
                      <th className="w-full">Método</th>
                      <th className="w-[1%] whitespace-nowrap px-md text-right">Valor</th>
                      <th className="w-[1%]" />
                    </tr>
                  </thead>
                  <tbody>
                    {c.payments.map((p) => (
                      <tr key={p.id} className="border-t border-neutral-100">
                        <td className="whitespace-nowrap py-xs pr-md tabular-nums">
                          {formatDateTime(p.paidAt)}
                        </td>
                        <td className="whitespace-nowrap pr-md">
                          {PAYMENT_KIND_LABEL[p.kind] ?? p.kind}
                          {p.reversed && ' (estornado)'}
                        </td>
                        <td>{paymentMethodLabel(p.method)}</td>
                        <td
                          className={`whitespace-nowrap px-md text-right tabular-nums ${Number(p.amount) < 0 ? 'text-outflow-700' : ''}`}
                        >
                          {brl(p.amount)}
                        </td>
                        <td className="text-right">
                          {canReverse(p) && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Estornar pagamento de ${brl(p.amount)}`}
                              onClick={() => setReverseId(p.id)}
                            >
                              Estornar
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="space-y-sm md:hidden" data-testid="contract-payments-cards">
                {c.payments.map((p) => (
                  <li key={p.id} className="rounded-md border border-neutral-200 p-sm text-sm">
                    <div className="flex items-baseline justify-between gap-sm">
                      <span className="font-semibold">
                        {PAYMENT_KIND_LABEL[p.kind] ?? p.kind}
                        {p.reversed && ' (estornado)'}
                      </span>
                      <span
                        className={`whitespace-nowrap font-semibold ${Number(p.amount) < 0 ? 'text-outflow-700' : ''}`}
                      >
                        {brl(p.amount)}
                      </span>
                    </div>
                    <p className="text-neutral-700">
                      <span>{paymentMethodLabel(p.method)}</span> · {formatDateTime(p.paidAt)}
                    </p>
                    {canReverse(p) && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-xs min-h-[44px]"
                        aria-label={`Estornar pagamento de ${brl(p.amount)}`}
                        onClick={() => setReverseId(p.id)}
                      >
                        Estornar
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="max-w-none" data-testid="contract-document-card">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-sm space-y-0 pb-sm">
          <CardTitle className="flex flex-wrap items-center gap-sm text-base">
            {signedDoc ? 'Via assinada pelas duas partes' : `Contrato (versão ${c.currentVersion})`}
            {/* O documento é sempre o mesmo; o selo diz em que pé está a assinatura. */}
            {!signedDoc && signedOffline && (
              <Badge variant="success" data-testid="contract-doc-offline-badge">
                Assinado fora do sistema em {formatDateTime(c.acceptedAt!)}
              </Badge>
            )}
            {!signedDoc && !signedOffline && c.status === 'awaiting_acceptance' && (
              <Badge variant="outline">Aguardando assinatura</Badge>
            )}
          </CardTitle>
          {signedUrl && signedDoc && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="contract-signed-download"
              onClick={() => {
                const a = document.createElement('a');
                a.href = signedUrl;
                a.download = signedDoc.filename;
                document.body.appendChild(a);
                a.click();
                a.remove();
              }}
            >
              Baixar via assinada
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {signedUrl && signedDoc ? (
            // Assinado na ZapSign: a via que vale é a de lá, com as duas assinaturas sobre
            // as linhas.
            <>
              <iframe
                title="Via assinada do contrato"
                data-testid="contract-signed-frame"
                src={signedUrl}
                className="h-[32rem] w-full rounded-md border border-neutral-200 bg-white"
              />
              <p className="mt-sm text-xs text-neutral-600" data-testid="contract-signed-meta">
                {signedDoc.signedAt ? `Assinado em ${formatDateTime(signedDoc.signedAt)} · ` : ''}
                SHA-256 {signedDoc.sha256.slice(0, 12)}… · {Math.round(signedDoc.sizeBytes / 1024)} KB
              </p>
              {textoDaVersao}
            </>
          ) : pdfUrl ? (
            // Papel assinado ou assinatura pendente: o contrato do sistema, com o papel
            // timbrado, como ele sai impresso. Sem assinatura nenhuma no documento.
            <>
              <iframe
                title={`Contrato ${c.code}`}
                data-testid="contract-pdf-frame"
                src={pdfUrl}
                className="h-[32rem] w-full rounded-md border border-neutral-200 bg-white"
              />
              {textoDaVersao}
            </>
          ) : (
            /* Enquanto o PDF não chega (ou se falhar), o texto da versão segura a tela.
               Documento numa caixa com rolagem: antes esticava a página (quick 261224-ctd). */
            <div className="max-h-[32rem] overflow-y-auto pr-sm">
              <div className="max-w-[80ch]">
                <ContractTextView text={c.currentText} />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <ContractPaymentDialog contract={c} open={payOpen} onOpenChange={setPayOpen} />
      <ReverseContractPaymentDialog
        paymentId={reverseId}
        onOpenChange={(o) => {
          if (!o) setReverseId(null);
        }}
      />
      <CancelContractDialog contract={c} open={cancelOpen} onOpenChange={setCancelOpen} />
      {editOpen && (
        <ContractFormDialog open contract={c} onOpenChange={(o) => setEditOpen(o)} />
      )}
    </div>
  );
}
