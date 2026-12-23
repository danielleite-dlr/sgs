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
  MarkContractSignedMutation,
  type MarkContractSignedResult,
} from '../api/contracts.api';
import { contractErrorMessage } from '../lib/contract-labels';

/** dd/mm/aaaa de hoje, no fuso de quem está usando. */
function todayBr(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/**
 * Marca um contrato como assinado fora do sistema — papel, PDF por WhatsApp, o que for.
 *
 * A data é pedida, e não assumida como hoje, porque o uso principal é regularizar
 * contrato antigo: assumir hoje gravaria uma data que não aconteceu.
 */
export function MarkSignedDialog({
  open,
  onOpenChange,
  contractId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  contractId: string;
}) {
  const [signedOn, setSignedOn] = useState(todayBr);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [run, { loading }] = useMutation<MarkContractSignedResult>(MarkContractSignedMutation);

  const iso = brDateToIso(signedOn);

  async function submit() {
    setError(null);
    if (!iso) {
      setError('Informe a data em que a cliente assinou, no formato dd/mm/aaaa.');
      return;
    }
    // Meio-dia local: a data não muda de dia ao virar para UTC.
    const signedAt = new Date(`${iso}T12:00:00`);
    try {
      const r = await run({
        variables: { id: contractId, signedAt: signedAt.toISOString(), note: note.trim() || null },
      });
      const payload = r.data?.markContractSigned;
      const err = payload?.errors?.[0];
      if (err) {
        setError(contractErrorMessage(err));
        return;
      }
      toast.success('Contrato marcado como assinado.');
      onOpenChange(false);
    } catch {
      setError('Não foi possível marcar o contrato. Tente de novo.');
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="mark-signed-dialog">
        <DialogHeader>
          <DialogTitle>Marcar como assinado fora do sistema</DialogTitle>
          <DialogDescription>
            Use quando a cliente já assinou em papel ou por outro meio. O contrato fica
            ativo e entra na Previsão de caixa. Isto não é assinatura eletrônica: fica
            registrado que foi você quem marcou.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-sm">
          <div>
            <Label htmlFor="mark-signed-date" className="text-xs font-semibold text-neutral-700">
              Data em que a cliente assinou
            </Label>
            <DateField
              id="mark-signed-date"
              value={signedOn}
              onChange={setSignedOn}
              data-testid="mark-signed-date"
              className="mt-xs"
            />
          </div>
          <div>
            <Label htmlFor="mark-signed-note" className="text-xs font-semibold text-neutral-700">
              Observação (opcional)
            </Label>
            <Textarea
              id="mark-signed-note"
              value={note}
              maxLength={500}
              placeholder="Ex.: assinado em papel no atendimento do dia."
              data-testid="mark-signed-note"
              className="mt-xs"
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-error-600" data-testid="mark-signed-error">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={loading}
            data-testid="mark-signed-submit"
            onClick={() => void submit()}
          >
            Marcar como assinado
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
