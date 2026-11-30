import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatCurrencyDisplay } from '@/features/catalog/utils/currency-mask';
import type { ComandaData, ComandaDiscountEventData } from '../../api/comandas.api';
import { DISCOUNT_ACTION_LABEL, describeDiscount, formatOrgDateTime } from '../../lib/discount';

// Fase 12.1 (D-04/D-05): Subtotal, Desconto com quem concedeu, quando e por quê, e histórico.

interface Props {
  comanda: ComandaData;
  canEdit: boolean;
  onEdit: () => void;
  onRemove: () => void;
  onAdd: () => void;
}

const REMOVED_ACTOR = 'Pessoa removida';

function eventValue(e: ComandaDiscountEventData): string {
  if (e.action === 'removed' || !e.type) return '—';
  return describeDiscount({ type: e.type, value: e.value ?? '0', amount: e.amount });
}

export function DiscountSummary({ comanda, canEdit, onEdit, onRemove, onAdd }: Props) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const discount = comanda.discount;
  const history = comanda.discountHistory;
  // Só serviço de agendamento ou pacote, fora de contrato de noiva, recebe desconto (D-01).
  const hasEligibleItem = comanda.items.some(
    (i) => i.kind === 'service' && !i.contractId && (i.appointmentId || i.packageId),
  );
  // "Dar desconto" precisa aparecer justamente quando não há desconto nem histórico.
  if (!discount && history.length === 0 && !(canEdit && hasEligibleItem)) return null;

  return (
    <div data-testid="comanda-discount" className="mt-sm border-t border-neutral-200 pt-sm">
      {discount && (
        <>
          <div
            data-testid="comanda-subtotal"
            className="flex justify-between gap-sm text-body text-neutral-600"
          >
            <span>Subtotal</span>
            <span className="whitespace-nowrap tabular-nums">
              R$ {formatCurrencyDisplay(comanda.subtotal)}
            </span>
          </div>
          <div
            data-testid="comanda-discount-row"
            className="mt-xs flex justify-between gap-sm text-body text-neutral-600"
          >
            <span>Desconto {describeDiscount(discount)}</span>
            <span className="whitespace-nowrap tabular-nums">
              - R$ {formatCurrencyDisplay(discount.amount)}
            </span>
          </div>
          <p data-testid="comanda-discount-meta" className="text-[12px] leading-4 text-neutral-500">
            Concedido por {discount.grantedByName ?? REMOVED_ACTOR} em{' '}
            {formatOrgDateTime(discount.grantedAt)} · Motivo: {discount.reason}
          </p>
          {canEdit && (
            <div className="mt-xs flex flex-wrap gap-xs">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[44px]"
                data-testid="comanda-discount-edit"
                onClick={onEdit}
              >
                Alterar
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[44px]"
                data-testid="comanda-discount-remove"
                onClick={onRemove}
              >
                Remover
              </Button>
            </div>
          )}
        </>
      )}
      {!discount && canEdit && hasEligibleItem && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-[44px]"
          data-testid="comanda-discount-add"
          onClick={onAdd}
        >
          Dar desconto
        </Button>
      )}
      {history.length > 0 && (
        <div className="mt-xs">
          <button
            type="button"
            data-testid="comanda-discount-history-toggle"
            aria-expanded={historyOpen}
            aria-controls="comanda-discount-history"
            className="inline-flex min-h-[44px] items-center gap-xs text-[12px] font-semibold text-primary-700"
            onClick={() => setHistoryOpen((o) => !o)}
          >
            {historyOpen ? 'Esconder histórico' : `Ver histórico (${history.length})`}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${historyOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          {historyOpen && (
            <ol
              id="comanda-discount-history"
              data-testid="comanda-discount-history"
              className="space-y-xs"
            >
              {history.map((e) => (
                <li
                  key={e.id}
                  data-testid="comanda-discount-history-item"
                  className="rounded-md border border-neutral-200 px-sm py-xs text-[12px] leading-4 text-neutral-600"
                >
                  <p className="font-semibold text-neutral-800">
                    {DISCOUNT_ACTION_LABEL[e.action] ?? e.action} · {eventValue(e)}
                  </p>
                  <p className="tabular-nums">
                    {e.actorName ?? REMOVED_ACTOR} · {formatOrgDateTime(e.createdAt)}
                  </p>
                  <p className="break-words">Motivo: {e.reason}</p>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
