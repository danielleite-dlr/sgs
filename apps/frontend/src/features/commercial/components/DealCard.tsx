import { useEffect, useRef } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { AlertCircle, Calendar, Clock, MoreVertical, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { CommercialDeal, CommercialStage } from '../api/deals.api';
import { useCommercialAccess } from '../commercial-permissions';
import {
  KIND_LABEL,
  formatDateTime,
  formatMoney,
  formatYmd,
  sourceLabel,
} from '../lib/commercial-labels';
import { formatIdle, idleSince } from '../lib/pipeline';

interface Props {
  deal: CommercialDeal;
  /** Etapas abertas (destinos do menu "Mover para…"). */
  openStages: CommercialStage[];
  onMove: (deal: CommercialDeal, stage: CommercialStage) => void;
  onWin: (deal: CommercialDeal) => void;
  onLose: (deal: CommercialDeal) => void;
  /** Abre o painel do negócio. */
  onOpen: (deal: CommercialDeal) => void;
}

/** Selos de origem com destaque (os demais não aparecem no card). */
const SOURCE_TAG: Record<string, string> = {
  whatsapp: 'border-success-200 bg-success-50 text-success-700',
  site: 'border-primary-200 bg-primary-50 text-primary-700',
  instagram: 'border-primary-200 bg-primary-50 text-primary-700',
};

/** Conteúdo visual do card (também usado no "fantasma" do arraste). */
export function DealCardBody({ deal }: { deal: CommercialDeal }) {
  const kindLabel = `${KIND_LABEL[deal.kind] ?? deal.kind}${
    deal.kind === 'debutante' && deal.beneficiaryName ? ` — ${deal.beneficiaryName}` : ''
  }`;
  const isOpen = deal.status === 'open';
  const since = idleSince(deal);
  return (
    <>
      <div className="mb-xs flex flex-wrap gap-xs pr-lg">
        {deal.packageName && (
          <span className="max-w-full truncate rounded-full border border-primary-100 bg-primary-50 px-sm py-[1px] text-[11px] font-medium text-primary-700">
            {deal.packageName}
          </span>
        )}
        {SOURCE_TAG[deal.source] && (
          <span
            className={cn(
              'rounded-full border px-sm py-[1px] text-[11px] font-medium',
              SOURCE_TAG[deal.source],
            )}
          >
            {sourceLabel(deal.source)}
          </span>
        )}
      </div>
      <p className="line-clamp-1 break-all text-sm font-bold uppercase text-primary-800">
        {deal.lead.fullName}
      </p>
      <p className="line-clamp-1 text-xs text-neutral-600">{kindLabel}</p>
      <div className="mt-xs space-y-[2px] text-xs text-neutral-600">
        <p className="flex items-center gap-xs">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-neutral-400" aria-hidden />
          <span className="truncate">{deal.eventDate ? formatYmd(deal.eventDate) : 'Sem data'}</span>
        </p>
        <p className="flex items-center gap-xs">
          <User className="h-3.5 w-3.5 shrink-0 text-neutral-400" aria-hidden />
          <span className="truncate">{deal.assignee?.displayName ?? 'Sem responsável'}</span>
        </p>
      </div>
      <div className="mt-sm flex flex-wrap items-center justify-between gap-xs border-t border-dashed border-neutral-200 pt-sm">
        <span className="text-sm font-bold text-neutral-900">{formatMoney(deal.finalAmount)}</span>
        {isOpen && (
          <span
            className={cn(
              'inline-flex items-center gap-[2px] rounded px-xs py-[1px] text-[10px] font-medium',
              deal.overdue ? 'bg-error-50 text-error-700' : 'bg-neutral-100 text-neutral-600',
            )}
            title={
              deal.overdue
                ? 'Prazo da etapa estourado: cliente sem atendimento há mais tempo que o permitido.'
                : 'Tempo desde o último atendimento.'
            }
          >
            <Clock className="h-3 w-3" aria-hidden />
            {formatIdle(since)} | sem interação desde {formatDateTime(since)}
          </span>
        )}
      </div>
    </>
  );
}

export function DealCard({ deal, openStages, onMove, onWin, onLose, onOpen }: Props) {
  // D-21: ponto único no front para "Marcar como ganho".
  const { canWin } = useCommercialAccess();
  const isOpen = deal.status === 'open';
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: deal.id,
    disabled: !isOpen,
  });
  // Soltar um card após arrastar dispara um "click"; não abre o painel nesse caso.
  const draggedRef = useRef(false);
  useEffect(() => {
    if (isDragging) {
      draggedRef.current = true;
      return;
    }
    if (!draggedRef.current) return;
    const t = window.setTimeout(() => {
      draggedRef.current = false;
    }, 150);
    return () => window.clearTimeout(t);
  }, [isDragging]);
  function handleOpen() {
    if (draggedRef.current) return;
    onOpen(deal);
  }
  const targets = openStages.filter((s) => s.id !== deal.stage.id);

  return (
    <li
      ref={setNodeRef}
      data-testid={`deal-${deal.id}`}
      data-overdue={deal.overdue ? 'true' : undefined}
      className={cn(
        'group relative rounded-lg border bg-white p-md shadow-sm transition-colors hover:border-primary-300',
        isOpen && deal.overdue ? 'border-error-500 border-l-4' : 'border-neutral-200',
        isDragging && 'opacity-30',
      )}
    >
      {isOpen && deal.overdue && (
        <AlertCircle
          className="absolute right-xl top-sm h-4 w-4 text-error-500"
          aria-label="Prazo da etapa estourado"
        />
      )}
      <div
        className={cn('cursor-pointer pr-lg', isOpen && 'touch-none')}
        onClick={handleOpen}
        {...(isOpen ? listeners : {})}
        {...(isOpen ? attributes : {})}
        role="button"
        tabIndex={0}
        aria-label={`Abrir ${deal.lead.fullName}`}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onOpen(deal);
          }
        }}
      >
        <DealCardBody deal={deal} />
      </div>
      {isOpen && (
        <div className="absolute right-[2px] top-[2px]">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                aria-label={`Ações de ${deal.lead.fullName}`}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Mover para…</DropdownMenuLabel>
              {targets.map((s) => (
                <DropdownMenuItem key={s.id} onSelect={() => onMove(deal, s)}>
                  {s.name}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              {canWin && (
                <DropdownMenuItem onSelect={() => onWin(deal)}>Marcar como ganho</DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => onLose(deal)}>Marcar como perdido</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </li>
  );
}
