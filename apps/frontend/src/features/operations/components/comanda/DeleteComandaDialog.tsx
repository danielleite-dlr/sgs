import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DeleteComandaMutation, type DeleteComandaResult } from '../../api/comandas.api';

const MIN_REASON = 3;
const MAX_REASON = 400;

interface Props {
  comandaId: string;
  comandaCode: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Chamado só quando a exclusão deu certo (a tela sai da comanda). */
  onDeleted: () => void;
}

function DeleteForm({
  comandaId,
  comandaCode,
  onClose,
  onDeleted,
}: {
  comandaId: string;
  comandaCode: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [remove, { loading }] = useMutation<DeleteComandaResult>(DeleteComandaMutation, {
    // A lista de comandas perde a comanda das "abertas" e a agenda perde o
    // agendamento que caiu junto (261217-exc).
    refetchQueries: ['Comandas', 'Appointments'],
  });
  const valid = reason.trim().length >= MIN_REASON;

  async function submit() {
    if (!valid) return;
    setError('');
    try {
      const res = await remove({ variables: { input: { id: comandaId, reason: reason.trim() } } });
      const errors = res.data?.deleteComanda.errors ?? [];
      if (errors.length > 0) {
        setError(errors[0].message);
        return;
      }
      toast.success(`Comanda ${comandaCode} excluída.`);
      onDeleted();
    } catch {
      setError('Não foi possível excluir a comanda. Tente novamente.');
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Excluir comanda {comandaCode}</DialogTitle>
        <DialogDescription>
          A comanda sai das abertas e fica como cancelada no histórico, com o motivo e quem
          excluiu. Agendamento desta comanda que ainda não começou é cancelado junto, com o
          mesmo motivo. Atendimento em andamento ou pagamento lançado impedem a exclusão.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-xs">
        <Label htmlFor="delete-comanda-reason" className="text-xs font-semibold text-neutral-700">
          Motivo da exclusão
        </Label>
        <Textarea
          id="delete-comanda-reason"
          data-testid="delete-comanda-reason"
          value={reason}
          maxLength={MAX_REASON}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ex.: comanda aberta por engano"
        />
        {error && (
          <p role="alert" data-testid="delete-comanda-error" className="text-sm text-error-600">
            {error}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={!valid || loading}
          data-testid="delete-comanda-submit"
          onClick={() => void submit()}
        >
          Excluir comanda
        </Button>
      </DialogFooter>
    </>
  );
}

/** Quick 261217-exc: excluir comanda aberta (vira cancelada, nada é apagado). */
export function DeleteComandaDialog({
  comandaId,
  comandaCode,
  open,
  onOpenChange,
  onDeleted,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DeleteForm
          comandaId={comandaId}
          comandaCode={comandaCode}
          onClose={() => onOpenChange(false)}
          onDeleted={onDeleted}
        />
      </DialogContent>
    </Dialog>
  );
}
