import { useDroppable } from '@dnd-kit/core';
import { cn } from '@/lib/utils';
import type { CommercialDeal, CommercialStage } from '../api/deals.api';
import { centsToDecimal, formatMoney } from '../lib/commercial-labels';
import { sumCents } from '../lib/pipeline';
import { DealCard } from './DealCard';

interface Props {
  stage: CommercialStage;
  deals: CommercialDeal[];
  openStages: CommercialStage[];
  onMove: (deal: CommercialDeal, stage: CommercialStage) => void;
  onWin: (deal: CommercialDeal) => void;
  onLose: (deal: CommercialDeal) => void;
  onOpen: (deal: CommercialDeal) => void;
}

export function StageColumn({ stage, deals, openStages, onMove, onWin, onLose, onOpen }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  const total = sumCents(deals);

  return (
    <section
      aria-label={stage.name}
      data-testid={`stage-${stage.id}`}
      className="flex w-[300px] shrink-0 snap-start flex-col"
    >
      <header className="mb-sm px-xs">
        <div className="flex items-center justify-between gap-sm">
          <h2 className="flex min-w-0 items-center gap-xs text-sm font-bold text-neutral-900">
            <span
              aria-hidden
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: stage.color }}
            />
            <span className="truncate">{stage.name}</span>
            <span className="sr-only"> ({deals.length})</span>
          </h2>
          <span
            aria-hidden
            className="rounded-full bg-neutral-100 px-sm py-[1px] text-xs font-bold text-neutral-700"
          >
            {deals.length}
          </span>
        </div>
        <p className="mt-[2px] flex justify-between text-xs text-neutral-600">
          <span>{stage.kind === 'open' ? formatMoney(centsToDecimal(total)) : ' '}</span>
          {stage.slaDays != null && <span>Prazo: {stage.slaDays} dia(s)</span>}
        </p>
      </header>
      <ul
        ref={setNodeRef}
        className={cn(
          'flex min-h-[120px] flex-1 flex-col gap-sm rounded-lg p-xs transition-colors',
          isOver && 'bg-primary-50 ring-2 ring-primary-300',
        )}
      >
        {deals.map((d) => (
          <DealCard
            key={d.id}
            deal={d}
            openStages={openStages}
            onMove={onMove}
            onWin={onWin}
            onLose={onLose}
            onOpen={onOpen}
          />
        ))}
        {deals.length === 0 && (
          <li className="flex min-h-[100px] items-center justify-center rounded-lg border-2 border-dashed border-neutral-200 text-xs text-neutral-500">
            Arraste cards aqui
          </li>
        )}
      </ul>
    </section>
  );
}
