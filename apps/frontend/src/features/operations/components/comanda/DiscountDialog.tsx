import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import {
  formatCurrencyDisplay,
  maskCurrency,
  maskPercentage,
  unmaskCurrency,
} from '@/features/catalog/utils/currency-mask';
import {
  RemoveComandaDiscountMutation,
  SetComandaDiscountMutation,
  type ComandaDiscountData,
  type ComandaUserError,
  type RemoveComandaDiscountResult,
  type SetComandaDiscountResult,
} from '../../api/comandas.api';
import { DISCOUNT_REASON_MAX, DISCOUNT_REASON_MIN, type DiscountType } from '../../lib/discount';

// Fase 12.1 (D-04): dar, alterar ou remover o desconto da comanda aberta, sempre com motivo.

interface Props {
  comandaId: string;
  mode: 'set' | 'remove';
  current: ComandaDiscountData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const NETWORK_ERROR = 'Não foi possível salvar o desconto. Tente de novo.';
const SUCCESS_MESSAGE: Record<Props['mode'], string> = {
  set: 'Desconto atualizado.',
  remove: 'Desconto removido.',
};

function DiscountForm({
  comandaId,
  mode,
  current,
  onClose,
}: Omit<Props, 'open' | 'onOpenChange'> & { onClose: () => void }) {
  const [type, setType] = useState<DiscountType>(current?.type === 'amount' ? 'amount' : 'percent');
  const [value, setValue] = useState(current ? formatCurrencyDisplay(current.value) : '');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [setDiscount, setState] = useMutation<SetComandaDiscountResult>(SetComandaDiscountMutation);
  const [removeDiscount, removeState] = useMutation<RemoveComandaDiscountResult>(
    RemoveComandaDiscountMutation,
  );
  const loading = setState.loading || removeState.loading;
  const valid =
    reason.trim().length >= DISCOUNT_REASON_MIN &&
    (mode === 'remove' || Number(unmaskCurrency(value)) > 0);

  const title =
    mode === 'remove' ? 'Remover desconto' : current ? 'Alterar desconto' : 'Dar desconto';
  const description =
    mode === 'remove'
      ? 'O total volta ao valor cheio. O motivo fica no histórico.'
      : 'O desconto vale para os serviços do agendamento. A comissão continua sobre o valor cheio.';

  async function submit() {
    if (!valid) return;
    setError('');
    try {
      let errors: ComandaUserError[];
      if (mode === 'remove') {
        const res = await removeDiscount({
          variables: { input: { comandaId, reason: reason.trim() } },
        });
        errors = res.data?.removeComandaDiscount.errors ?? [];
      } else {
        const res = await setDiscount({
          variables: {
            input: { comandaId, type, value: unmaskCurrency(value), reason: reason.trim() },
          },
        });
        errors = res.data?.setComandaDiscount.errors ?? [];
      }
      if (errors.length > 0) {
        setError(errors[0].message);
        return;
      }
      toast.success(SUCCESS_MESSAGE[mode]);
      onClose();
    } catch {
      setError(NETWORK_ERROR);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <div className="space-y-sm">
        {mode === 'set' && (
          <div className="flex gap-sm">
            <div className="space-y-xs">
              <Label
                htmlFor="discount-dialog-type"
                className="text-xs font-semibold text-neutral-700"
              >
                Tipo
              </Label>
              <select
                id="discount-dialog-type"
                data-testid="discount-dialog-type"
                className="flex h-11 rounded-md border border-neutral-300 bg-white px-sm text-body"
                value={type}
                onChange={(e) => {
                  setType(e.target.value as DiscountType);
                  setValue('');
                }}
              >
                <option value="percent">%</option>
                <option value="amount">R$</option>
              </select>
            </div>
            <div className="min-w-0 flex-1 space-y-xs">
              <Label
                htmlFor="discount-dialog-value"
                className="text-xs font-semibold text-neutral-700"
              >
                {type === 'percent' ? 'Percentual' : 'Valor'}
              </Label>
              <Input
                id="discount-dialog-value"
                data-testid="discount-dialog-value"
                inputMode="numeric"
                className="min-h-[44px] tabular-nums"
                value={value}
                placeholder={type === 'percent' ? '0,00' : 'R$ 0,00'}
                onChange={(e) =>
                  setValue(
                    type === 'percent'
                      ? maskPercentage(e.target.value)
                      : maskCurrency(e.target.value),
                  )
                }
              />
            </div>
          </div>
        )}
        <div className="space-y-xs">
          <Label
            htmlFor="discount-dialog-reason"
            className="text-xs font-semibold text-neutral-700"
          >
            Motivo
          </Label>
          <Textarea
            id="discount-dialog-reason"
            data-testid="discount-dialog-reason"
            value={reason}
            maxLength={DISCOUNT_REASON_MAX}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ex.: cliente fiel"
          />
        </div>
        {error && (
          <p role="alert" data-testid="discount-dialog-error" className="text-sm text-error-600">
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
          variant={mode === 'remove' ? 'destructive' : 'default'}
          disabled={!valid || loading}
          data-testid="discount-dialog-submit"
          onClick={() => void submit()}
        >
          {mode === 'remove' ? 'Remover desconto' : 'Salvar desconto'}
        </Button>
      </DialogFooter>
    </>
  );
}

export function DiscountDialog({ comandaId, mode, current, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-testid="discount-dialog">
        <DiscountForm
          comandaId={comandaId}
          mode={mode}
          current={current}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
