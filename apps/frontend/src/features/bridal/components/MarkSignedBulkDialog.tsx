import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DateField } from '@/components/ui/date-field';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { brDateToIso } from '@/features/operations/lib/input-masks';
import {
  MarkContractsSignedMutation,
  type ContractSignFailure,
  type MarkContractsSignedResult,
} from '../api/contracts.api';
import { contractErrorMessage, todayBr } from '../lib/contract-labels';

export interface BulkSignTarget {
  id: string;
  code: string;
}

/**
 * Marca vários contratos como assinados fora do sistema de uma vez, com a mesma data.
 *
 * Existe porque a regularização não é de um contrato: quem começou a usar o sistema
 * depois de já vender no papel tem dezenas presos em rascunho, e abrir contrato por
 * contrato para marcar cada um é o que trava a Previsão de caixa na prática.
 *
 * A data é uma só para o lote. Quando um contrato do grupo assinou em outro dia, o jeito
 * certo é marcar esse pela tela dele — por isso o aviso no rodapé.
 */
export function MarkSignedBulkDialog({
  open,
  onOpenChange,
  targets,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Os contratos selecionados na lista; o código aparece se algum for recusado. */
  targets: BulkSignTarget[];
  /** Chamado quando ao menos um foi marcado, para a lista se atualizar. */
  onDone: (markedIds: string[]) => void;
}) {
  const [signedOn, setSignedOn] = useState(todayBr);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState<ContractSignFailure[]>([]);
  const [run, { loading }] = useMutation<MarkContractsSignedResult>(MarkContractsSignedMutation);

  const iso = brDateToIso(signedOn);
  const total = targets.length;
  const codeById = new Map(targets.map((t) => [t.id, t.code]));

  async function submit() {
    setError(null);
    setFailures([]);
    if (!iso) {
      setError('Informe a data em que as clientes assinaram, no formato dd/mm/aaaa.');
      return;
    }
    // Meio-dia local: a data não muda de dia ao virar para UTC.
    const signedAt = new Date(`${iso}T12:00:00`);
    try {
      const r = await run({
        variables: {
          ids: targets.map((t) => t.id),
          signedAt: signedAt.toISOString(),
          note: note.trim() || null,
        },
      });
      const payload = r.data?.markContractsSigned;
      const err = payload?.errors?.[0];
      if (err) {
        setError(contractErrorMessage(err));
        return;
      }
      const marcados = payload?.contracts ?? [];
      const recusados = payload?.failures ?? [];
      if (marcados.length > 0) {
        toast.success(
          marcados.length === 1
            ? '1 contrato marcado como assinado.'
            : `${marcados.length} contratos marcados como assinados.`,
        );
        onDone(marcados.map((c) => c.id));
      }
      // Com recusa o diálogo fica aberto: senão a pessoa não fica sabendo quais ficaram
      // de fora, e acha que marcou os 44.
      if (recusados.length > 0) {
        setFailures(recusados);
        return;
      }
      onOpenChange(false);
    } catch {
      setError('Não foi possível marcar os contratos. Tente de novo.');
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="mark-signed-bulk-dialog">
        <DialogHeader>
          <DialogTitle>
            {total === 1
              ? 'Marcar 1 contrato como assinado'
              : `Marcar ${total} contratos como assinados`}
          </DialogTitle>
          <DialogDescription>
            Use quando as clientes já assinaram em papel ou por outro meio. Os contratos
            ficam ativos e entram na Previsão de caixa. Isto não é assinatura eletrônica:
            fica registrado que foi você quem marcou.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-sm">
          <div>
            <Label
              htmlFor="mark-signed-bulk-date"
              className="text-xs font-semibold text-neutral-700"
            >
              Data em que as clientes assinaram
            </Label>
            <DateField
              id="mark-signed-bulk-date"
              value={signedOn}
              onChange={setSignedOn}
              data-testid="mark-signed-bulk-date"
              className="mt-xs"
            />
            <p className="mt-xs text-xs text-neutral-500">
              A mesma data vale para os {total === 1 ? 'contrato' : `${total} contratos`}.
              Assinou em dia diferente? Marque esse pela tela do contrato.
            </p>
          </div>
          <div>
            <Label
              htmlFor="mark-signed-bulk-note"
              className="text-xs font-semibold text-neutral-700"
            >
              Observação (opcional)
            </Label>
            <Textarea
              id="mark-signed-bulk-note"
              value={note}
              maxLength={500}
              placeholder="Ex.: contratos assinados em papel antes do sistema."
              data-testid="mark-signed-bulk-note"
              className="mt-xs"
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-error-600" data-testid="mark-signed-bulk-error">
              {error}
            </p>
          )}
          {failures.length > 0 && (
            <div
              role="alert"
              className="rounded-md border border-warning-200 bg-warning-50 p-sm text-sm"
              data-testid="mark-signed-bulk-failures"
            >
              <p className="font-semibold text-neutral-800">
                {failures.length === 1
                  ? '1 contrato ficou de fora:'
                  : `${failures.length} contratos ficaram de fora:`}
              </p>
              <ul className="mt-xs list-disc pl-md text-neutral-700">
                {failures.map((f) => (
                  <li key={f.id}>
                    {codeById.get(f.id) ?? f.id} — {f.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {failures.length > 0 ? 'Fechar' : 'Cancelar'}
          </Button>
          {failures.length === 0 && (
            <Button
              type="button"
              disabled={loading || total === 0}
              data-testid="mark-signed-bulk-submit"
              onClick={() => void submit()}
            >
              {total === 1 ? 'Marcar como assinado' : `Marcar ${total} como assinados`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
