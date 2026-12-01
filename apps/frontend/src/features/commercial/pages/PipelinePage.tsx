import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Filter, Plus, RefreshCw, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  CommercialDealQuery,
  CommercialDealsQuery,
  MoveCommercialDealMutation,
  type CommercialDeal,
  type CommercialDealPayload,
  type CommercialStage,
} from '../api/deals.api';
import { CommercialAssigneesQuery, CommercialStagesQuery } from '../api/leads.api';
import type { CommercialLead, CommercialMember } from '../api/leads.api';
import { useCommercialAccess } from '../commercial-permissions';
import { DealFormDialog } from '../components/DealFormDialog';
import { DealSheet } from '../components/deal-sheet/DealSheet';
import { LeadFormDialog } from '../components/LeadFormDialog';
import { LoseDealDialog } from '../components/LoseDealDialog';
import { PipelineBoard } from '../components/PipelineBoard';
import { DateRangeInputs, PillGroup } from '../components/pipeline/PeriodChips';
import { PipelineMetrics } from '../components/pipeline/PipelineMetrics';
import { WinDealDialog } from '../components/WinDealDialog';
import { KIND_LABEL, centsToDecimal, firstError, formatMoney } from '../lib/commercial-labels';
import {
  EMPTY_FILTERS,
  PERIOD_OPTIONS,
  STATUS_OPTIONS,
  filterDeals,
  hasActiveFilters,
  sumCents,
  type PipelineFilterState,
} from '../lib/pipeline';

const SELECT_CLASS =
  'min-h-[36px] rounded-md border border-neutral-200 bg-white px-sm text-sm text-neutral-800';
/** Fechados (ganhos/perdidos) carregados para métricas e filtros de período. */
const CLOSED_WINDOW_DAYS = 120;
/** Sem filtro de período/status, o quadro mostra só os fechados recentes. */
const BOARD_CLOSED_DAYS = 30;
const DAY_MS = 86_400_000;

export function PipelinePage() {
  const { isManager, canWin } = useCommercialAccess();
  const [params, setParams] = useSearchParams();
  const scrollRef = useRef<HTMLDivElement>(null);

  const [kind, setKind] = useState('');
  const [assignee, setAssignee] = useState(''); // '' = todos, 'none' = sem responsável, id
  const [filters, setFilters] = useState<PipelineFilterState>(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [totalMode, setTotalMode] = useState<'open' | 'all'>('open');
  const [dealToWin, setDealToWin] = useState<CommercialDeal | null>(null);
  const [dealToLose, setDealToLose] = useState<CommercialDeal | null>(null);
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [newDealLead, setNewDealLead] = useState<CommercialLead | null>(null);

  const serverFilter = {
    closedSinceDays: CLOSED_WINDOW_DAYS,
    limit: 500,
    kind: kind || null,
    assigneeMemberId: assignee && assignee !== 'none' ? assignee : null,
    unassigned: assignee === 'none' ? true : null,
  };
  const { data, loading, refetch } = useQuery<{
    commercialDeals: { items: CommercialDeal[] };
  }>(CommercialDealsQuery, { variables: { filter: serverFilter } });
  const { data: stagesData } = useQuery<{ commercialStages: CommercialStage[] }>(
    CommercialStagesQuery,
  );
  const { data: membersData } = useQuery<{ commercialAssignees: CommercialMember[] }>(
    CommercialAssigneesQuery,
    { skip: !isManager },
  );
  const [moveDeal] = useMutation<{ moveCommercialDeal: CommercialDealPayload }>(
    MoveCommercialDealMutation,
  );

  const stages = stagesData?.commercialStages ?? [];
  const deals = useMemo(() => data?.commercialDeals.items ?? [], [data]);
  const members = membersData?.commercialAssignees ?? [];

  // ?negocio=ID abre o painel; com &acao=ganhar|perder abre direto o diálogo (links da ficha).
  const negocioId = params.get('negocio');
  const acao = params.get('acao');
  const inList = negocioId ? (deals.find((d) => d.id === negocioId) ?? null) : null;
  const { data: linked } = useQuery<{ commercialDeal: CommercialDeal | null }>(
    CommercialDealQuery,
    { variables: { id: negocioId }, skip: !negocioId || (!!inList && !acao) },
  );
  const selectedDeal = inList ?? linked?.commercialDeal ?? null;

  function setNegocio(id: string | null) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('acao');
        if (id) next.set('negocio', id);
        else next.delete('negocio');
        return next;
      },
      { replace: !id },
    );
  }

  useEffect(() => {
    const d = linked?.commercialDeal;
    if (!d || !acao) return;
    if (acao === 'ganhar') {
      if (canWin) setDealToWin(d);
      else toast.error('Você não tem permissão para marcar negócios como ganhos.');
    } else if (acao === 'perder') {
      setDealToLose(d);
    }
    setParams({}, { replace: true });
  }, [linked, acao, canWin, setParams]);

  // Atalho do Painel: ?prazo=estourado mostra só negócios abertos com prazo da etapa estourado.
  const onlyOverdue = params.get('prazo') === 'estourado';
  function clearOverdue() {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('prazo');
        return next;
      },
      { replace: true },
    );
  }

  const filtered = useMemo(() => {
    const base = onlyOverdue ? deals.filter((d) => d.status === 'open' && d.overdue) : deals;
    const out = filterDeals(base, filters);
    if (filters.status || filters.period) return out;
    const cutoff = Date.now() - BOARD_CLOSED_DAYS * DAY_MS;
    return out.filter(
      (d) => d.status === 'open' || new Date(d.closedAt ?? d.stageEnteredAt).getTime() >= cutoff,
    );
  }, [deals, filters, onlyOverdue]);
  const active = hasActiveFilters(filters) || kind !== '' || assignee !== '' || onlyOverdue;

  const total = useMemo(() => {
    if (filters.status) {
      return {
        cents: sumCents(filtered),
        label: filters.status === 'won' ? 'Contratos fechados' : 'Perdidos',
      };
    }
    const base = totalMode === 'open' ? filtered.filter((d) => d.status === 'open') : filtered;
    return { cents: sumCents(base), label: totalMode === 'open' ? 'Em aberto' : 'Total' };
  }, [filtered, filters.status, totalMode]);

  function reload() {
    void refetch();
  }

  function requestWin(deal: CommercialDeal) {
    if (!canWin) {
      toast.error('Você não tem permissão para marcar negócios como ganhos.');
      return;
    }
    setDealToWin(deal);
  }

  /** Troca de etapa pelo painel: ganho/perda passam pelos diálogos (correção do Atimos). */
  async function changeStage(deal: CommercialDeal, stage: CommercialStage) {
    if (stage.kind === 'won') return requestWin(deal);
    if (stage.kind === 'lost') return setDealToLose(deal);
    try {
      const res = await moveDeal({ variables: { id: deal.id, stageId: stage.id } });
      const p = res.data?.moveCommercialDeal;
      if (p?.errors.length) toast.error(firstError(p.errors, 'Não foi possível mover o negócio.'));
      else {
        toast.success(`Movido para ${stage.name}.`);
        reload();
      }
    } catch {
      toast.error('Não foi possível mover o negócio. Tente novamente.');
    }
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setKind('');
    setAssignee('');
    if (onlyOverdue) clearOverdue();
  }

  const scrollBy = (dx: number) => scrollRef.current?.scrollBy({ left: dx, behavior: 'smooth' });

  return (
    <div>
      {isManager && <PipelineMetrics deals={deals} />}

      <div className="mb-md flex flex-wrap items-end justify-between gap-sm">
        <div>
          <h1 className="font-serif text-headline-lg text-neutral-800">Pipeline Comercial</h1>
          <p className="flex flex-wrap items-center gap-xs text-sm text-neutral-600">
            <span>
              {total.label}:{' '}
              <strong
                data-testid="pipeline-total"
                className={cn(filters.status === 'won' && 'text-success-700')}
              >
                {formatMoney(centsToDecimal(total.cents))}
              </strong>
              {active && (
                <span className="ml-xs text-xs text-neutral-500">
                  ({filtered.length} negócio{filtered.length !== 1 ? 's' : ''})
                </span>
              )}
            </span>
            {!filters.status && (
              <button
                type="button"
                onClick={() => setTotalMode((m) => (m === 'open' ? 'all' : 'open'))}
                className="text-xs text-neutral-600 underline underline-offset-2 hover:text-neutral-900"
              >
                {totalMode === 'open' ? 'ver todos' : 'só em aberto'}
              </button>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-xs">
          <Button
            type="button"
            variant={showFilters ? 'default' : 'outline'}
            size="icon"
            className="relative h-10 w-10"
            aria-label="Filtros"
            aria-expanded={showFilters}
            onClick={() => setShowFilters((s) => !s)}
          >
            <Filter className="h-4 w-4" />
            {active && !showFilters && (
              <span
                data-testid="filters-dot"
                className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-primary"
              />
            )}
          </Button>
          <div className="hidden items-center rounded-md border border-neutral-200 bg-white lg:flex">
            <button
              type="button"
              aria-label="Rolar para a esquerda"
              onClick={() => scrollBy(-320)}
              className="inline-flex h-10 w-10 items-center justify-center text-neutral-600 hover:bg-neutral-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="h-4 w-px bg-neutral-200" />
            <button
              type="button"
              aria-label="Rolar para a direita"
              onClick={() => scrollBy(320)}
              className="inline-flex h-10 w-10 items-center justify-center text-neutral-600 hover:bg-neutral-50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-10 w-10"
            aria-label="Recarregar pipeline"
            disabled={loading}
            onClick={reload}
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          </Button>
          {isManager && (
            <Link
              to="/comercial/configuracoes?aba=etapas"
              className="inline-flex min-h-[40px] items-center px-xs text-sm font-semibold text-primary-700 underline"
            >
              Configurar etapas
            </Link>
          )}
          <Button type="button" className="h-10" onClick={() => setNewLeadOpen(true)}>
            <Plus className="mr-xs h-4 w-4" aria-hidden />
            Novo negócio
          </Button>
        </div>
      </div>

      {onlyOverdue && (
        <div className="mb-sm flex flex-wrap items-center gap-xs">
          <span
            data-testid="overdue-chip"
            className="inline-flex items-center gap-xs rounded-full border border-warning-200 bg-warning-50 px-sm py-[2px] text-xs font-semibold text-warning-700"
          >
            Só negócios com prazo estourado
            <button
              type="button"
              aria-label="Remover filtro de prazo estourado"
              onClick={clearOverdue}
              className="inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-warning-100"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        </div>
      )}

      {showFilters && (
        <div
          data-testid="pipeline-filters"
          className="mb-md space-y-sm rounded-lg border border-neutral-200 bg-white p-sm"
        >
          <div className="flex flex-wrap items-center gap-sm">
            <div className="relative min-w-[200px] max-w-xs flex-1">
              <Search
                aria-hidden
                className="absolute left-sm top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
              />
              <input
                type="search"
                aria-label="Buscar cliente"
                placeholder="Buscar cliente, telefone ou pacote..."
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                className="min-h-[36px] w-full rounded-md border border-neutral-200 bg-white pl-xl pr-sm text-sm"
              />
            </div>
            {isManager && (
              <select
                aria-label="Responsável"
                className={SELECT_CLASS}
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
              >
                <option value="">Todos os responsáveis</option>
                <option value="none">Sem responsável</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label="Tipo"
              className={SELECT_CLASS}
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              <option value="">Todos os tipos</option>
              {Object.entries(KIND_LABEL).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-sm">
            <span className="text-xs text-neutral-600">Período:</span>
            <PillGroup
              label="Período"
              toggleable
              options={PERIOD_OPTIONS}
              value={filters.period}
              onChange={(period) => setFilters((f) => ({ ...f, period }))}
            />
            {filters.period === 'custom' && (
              <DateRangeInputs
                from={filters.customFrom}
                to={filters.customTo}
                onFrom={(customFrom) => setFilters((f) => ({ ...f, customFrom }))}
                onTo={(customTo) => setFilters((f) => ({ ...f, customTo }))}
              />
            )}
            <span className="text-xs text-neutral-600">Status:</span>
            <PillGroup
              label="Status"
              toggleable
              options={STATUS_OPTIONS}
              value={filters.status}
              onChange={(status) => setFilters((f) => ({ ...f, status }))}
            />
            {active && (
              <Button type="button" variant="outline" className="h-9 px-sm text-xs" onClick={clearFilters}>
                <X className="mr-xs h-3.5 w-3.5" aria-hidden />
                Limpar filtros
              </Button>
            )}
            <span className="ml-auto text-xs text-neutral-600">
              {filtered.length} de {deals.length} negócio{deals.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
      )}

      {loading && stages.length === 0 ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <PipelineBoard
          stages={stages}
          deals={filtered}
          onWin={setDealToWin}
          onLose={setDealToLose}
          onOpen={(d) => setNegocio(d.id)}
          scrollRef={scrollRef}
        />
      )}

      <DealSheet
        open={negocioId !== null && !acao}
        deal={selectedDeal}
        onClose={() => setNegocio(null)}
        stages={stages}
        assignees={members}
        isManager={isManager}
        onStageChange={(d, s) => void changeStage(d, s)}
        onChanged={reload}
      />

      <WinDealDialog
        deal={dealToWin}
        open={dealToWin !== null}
        onOpenChange={(o) => {
          if (!o) setDealToWin(null);
        }}
        onDone={reload}
      />
      <LoseDealDialog
        deal={dealToLose}
        open={dealToLose !== null}
        onOpenChange={(o) => {
          if (!o) setDealToLose(null);
        }}
        onDone={reload}
      />
      {newLeadOpen && (
        <LeadFormDialog
          open
          onOpenChange={setNewLeadOpen}
          onSaved={(lead) => {
            setNewLeadOpen(false);
            setNewDealLead(lead);
          }}
        />
      )}
      {newDealLead && (
        <DealFormDialog
          open
          onOpenChange={(o) => !o && setNewDealLead(null)}
          leadId={newDealLead.id}
          defaultSource={newDealLead.source}
          onSaved={(deal) => {
            setNewDealLead(null);
            reload();
            setNegocio(deal.id);
          }}
        />
      )}
    </div>
  );
}
