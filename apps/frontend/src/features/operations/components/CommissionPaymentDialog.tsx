import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DateField } from '@/components/ui/date-field';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { NATIVE_SELECT_CLASS } from '@/lib/field-classes';
// as mesmas cinco formas da comanda; o backend aceita exatamente estas
import { PAYMENT_METHODS } from '../lib/operations-labels';
import { brDateToIso, isoToBrDate } from '../lib/input-masks';
import {
  formatCurrencyDisplay,
  maskCurrency,
  unmaskCurrency,
} from '@/features/catalog/utils/currency-mask';
import {
  CommissionPaymentsQuery,
  CommissionTotalsQuery,
  RecordCommissionPaymentMutation,
  type CommissionPaymentPayloadResult,
} from '../api/financial.api';

function todayBr(): string {
  const d = new Date();
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
  return isoToBrDate(iso);
}

export interface CommissionPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  memberId: string;
  memberName: string;
  /** Em aberto no período, só para sugerir o valor. */
  suggested?: string | null;
  /** Período em cartaz, para refazer as listas depois de salvar. */
  period: { from: string; to: string };
  filterId: string | null;
}

export function CommissionPaymentDialog({
  open,
  onOpenChange,
  memberId,
  memberName,
  suggested,
  period,
  filterId,
}: CommissionPaymentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-testid="commission-payment-dialog">
        {open && (
          <PaymentForm
            memberId={memberId}
            memberName={memberName}
            suggested={suggested}
            period={period}
            filterId={filterId}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PaymentForm({
  memberId,
  memberName,
  suggested,
  period,
  filterId,
  onClose,
}: Omit<CommissionPaymentDialogProps, 'open' | 'onOpenChange'> & { onClose: () => void }) {
  // o em aberto entra como sugestão; valor negativo (adiantado) não sugere nada
  const initial =
    suggested && Number(suggested) > 0 ? formatCurrencyDisplay(suggested) : '';
  const [amount, setAmount] = useState(initial);
  const [paidOn, setPaidOn] = useState(todayBr());
  const [method, setMethod] = useState('pix');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const refetch = [
    { query: CommissionTotalsQuery, variables: { ...period, memberId: filterId } },
    { query: CommissionPaymentsQuery, variables: { ...period, memberId: filterId } },
  ];
  const [record, { loading }] = useMutation<CommissionPaymentPayloadResult>(
    RecordCommissionPaymentMutation,
    { refetchQueries: refetch, awaitRefetchQueries: true },
  );

  const amountCents = unmaskCurrency(amount);
  const paidOnIso = brDateToIso(paidOn);
  const valid = !!amountCents && Number(amountCents) > 0 && paidOnIso !== null;

  async function submit() {
    setError('');
    if (!valid) {
      setError('Informe um valor maior que zero e uma data válida.');
      return;
    }
    try {
      const res = await record({
        variables: {
          input: {
            memberId,
            amount: amountCents,
            paidOn: paidOnIso,
            method,
            note: note.trim() || null,
          },
        },
      });
      const errs = res.data?.recordCommissionPayment?.errors ?? [];
      if (errs.length > 0) {
        setError(errs[0].message);
        return;
      }
      toast.success(`Pagamento de ${memberName} registrado.`);
      onClose();
    } catch {
      setError('Não foi possível registrar o pagamento. Tente novamente.');
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <DialogHeader>
        <DialogTitle>Registrar pagamento</DialogTitle>
        <DialogDescription>
          Pagamento de comissão a {memberName}. Entra no Financeiro como saída.
        </DialogDescription>
      </DialogHeader>

      <div className="my-md space-y-sm">
        <div>
          <Label htmlFor="commission-payment-amount" className="text-xs font-semibold text-neutral-700">
            Valor (R$)
          </Label>
          <Input
            id="commission-payment-amount"
            className="mt-xs tabular-nums"
            inputMode="numeric"
            value={amount}
            data-testid="commission-payment-amount"
            onChange={(e) => setAmount(maskCurrency(e.target.value))}
          />
          {suggested && Number(suggested) > 0 && (
            <p className="mt-xs text-xs text-neutral-600">
              Em aberto no período: R$ {formatCurrencyDisplay(suggested)}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="commission-payment-date" className="text-xs font-semibold text-neutral-700">
            Data do pagamento
          </Label>
          <DateField
            id="commission-payment-date"
            value={paidOn}
            onChange={setPaidOn}
            data-testid="commission-payment-date"
            className="mt-xs"
          />
        </div>

        <div>
          <Label htmlFor="commission-payment-method" className="text-xs font-semibold text-neutral-700">
            Forma de pagamento
          </Label>
          <select
            id="commission-payment-method"
            className={`mt-xs ${NATIVE_SELECT_CLASS}`}
            value={method}
            data-testid="commission-payment-method"
            onChange={(e) => setMethod(e.target.value)}
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label htmlFor="commission-payment-note" className="text-xs font-semibold text-neutral-700">
            Observação (opcional)
          </Label>
          <Input
            id="commission-payment-note"
            className="mt-xs"
            value={note}
            maxLength={200}
            placeholder="ex.: adiantamento de dezembro"
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-error-600">
            {error}
          </p>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={loading} data-testid="commission-payment-submit">
          {loading ? 'Salvando…' : 'Registrar pagamento'}
        </Button>
      </DialogFooter>
    </form>
  );
}
