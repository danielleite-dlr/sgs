import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@apollo/client';
import { CheckCircle2, Clock, FolderOpen, Plus, Search, Wallet } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatCurrencyDisplay } from '@/features/catalog/utils/currency-mask';
import { toDisplayName } from '@/lib/format-name';
import { matchesNameOrPhone } from '@/lib/search-text';
import { cn } from '@/lib/utils';
import { useBridalPermission, useCanWriteContract } from '../bridal-permissions';
import {
  ContractsQuery,
  ContractsSummaryQuery,
  type ContractsResult,
  type ContractsSummaryResult,
} from '../api/contracts.api';
import { CONTRACT_STATUS_LABEL, derivedBadges, formatDateOnly } from '../lib/contract-labels';
import { ContractFormDialog } from '../components/ContractFormDialog';
import { MarkSignedBulkDialog } from '../components/MarkSignedBulkDialog';
import { ContractIntegrationsTab } from '../components/ContractIntegrationsTab';
import { ContractSettingsTab } from '../components/ContractSettingsTab';

const brl = (v: string) => `R$ ${formatCurrencyDisplay(v)}`;

/** Mesmo cartão do painel Comercial, para os dois topos lerem igual. */
const CARD = 'rounded-lg border border-neutral-200 bg-white p-md';

/** Dez por página: é o que cabe sem a lista rolar junto com os cartões e os filtros. */
const PAGE_SIZE = 10;

const FILTERS = [
  { value: 'all', label: 'Todos', vars: {} },
  {
    value: 'deposit_pending',
    label: 'Entrada pendente',
    vars: { derived: 'deposit_pending' },
  },
  {
    value: 'due_soon',
    label: 'Vence em 3 dias',
    vars: { derived: 'due_soon' },
  },
  { value: 'overdue', label: 'Vencidos', vars: { derived: 'overdue' } },
  { value: 'settled', label: 'Quitados', vars: { derived: 'settled' } },
  { value: 'cancelled', label: 'Cancelados', vars: { status: 'cancelled' } },
] as const;

/**
 * Contrato que ainda não foi assinado por caminho nenhum — é o que a marcação em lote
 * regulariza. Contrato já ativo tem aceite (link, ZapSign ou marcação) e não entra: a
 * marcação sobrescreveria um aceite de verdade.
 */
const PENDING_SIGN = new Set(['draft', 'awaiting_acceptance']);

/** ?aba=configuracoes e ?aba=integracoes abrem a aba certa direto do link. */
function tabFromParam(aba: string | null): string {
  if (aba === 'configuracoes') return 'settings';
  if (aba === 'integracoes') return 'integrations';
  return 'contracts';
}

function SummaryCard({
  icon,
  tone,
  label,
  value,
  testId,
}: {
  icon: ReactNode;
  tone: string;
  label: string;
  value: ReactNode;
  testId: string;
}) {
  return (
    <div className={cn(CARD, 'flex items-start justify-between gap-sm')} data-testid={testId}>
      <div className="min-w-0">
        <p className="text-overline uppercase text-neutral-500">{label}</p>
        <p className="mt-xs text-xl font-bold tabular-nums text-neutral-900">{value}</p>
      </div>
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', tone)}>
        {icon}
      </span>
    </div>
  );
}

export function ContractsPage() {
  const canRead = useBridalPermission('contract.read');
  const canWrite = useCanWriteContract();
  const canSettings = useBridalPermission('contract.settings');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const groupParam = params.get('grupo');
  const newParam = params.get('novo');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['value']>('all');
  const active = FILTERS.find((f) => f.value === filter)!;
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [page, setPage] = useState(1);

  const { data, loading, error, refetch } = useQuery<ContractsResult>(ContractsQuery, {
    variables: active.vars,
    skip: !canRead,
  });
  const { data: summaryData, refetch: refetchSummary } = useQuery<ContractsSummaryResult>(
    ContractsSummaryQuery,
    { skip: !canRead },
  );
  const summary = summaryData?.contractsSummary;

  const contracts = useMemo(
    () =>
      (data?.contracts ?? []).filter((c) =>
        matchesNameOrPhone(
          [c.brideName, c.contractorName, c.code, c.groupName],
          [c.bridePhone, c.contractorPhone],
          search,
        ),
      ),
    [data, search],
  );

  // A seleção e a página valem para o que está na tela: mudar o filtro ou a busca zera as
  // duas, para ninguém marcar em lote um contrato que não está mais vendo.
  useEffect(() => {
    setSelected(new Set());
    setPage(1);
  }, [filter, search]);

  const pageCount = Math.max(1, Math.ceil(contracts.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const from = (current - 1) * PAGE_SIZE;
  const rows = contracts.slice(from, from + PAGE_SIZE);

  // Selecionáveis da lista inteira e só da página: a caixinha do cabeçalho marca a página
  // e a barra oferece esticar para o resto. Com 44 rascunhos, marcar de 10 em 10 seria
  // justamente o trabalho que a seleção em lote veio tirar.
  const selectable = useMemo(
    () => contracts.filter((c) => PENDING_SIGN.has(c.status)),
    [contracts],
  );
  const pageSelectable = rows.filter((c) => PENDING_SIGN.has(c.status));
  const targets = useMemo(
    () => selectable.filter((c) => selected.has(c.id)).map((c) => ({ id: c.id, code: c.code })),
    [selectable, selected],
  );
  const pageChecked = pageSelectable.length > 0 && pageSelectable.every((c) => selected.has(c.id));
  const pageSome = pageSelectable.some((c) => selected.has(c.id));

  function toggle(id: string, on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function togglePage(on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const c of pageSelectable) {
        if (on) next.add(c.id);
        else next.delete(c.id);
      }
      return next;
    });
  }

  function closeForm() {
    const next = new URLSearchParams(params);
    next.delete('grupo');
    next.delete('novo');
    setParams(next, { replace: true });
  }

  const cards = (
    <div className="grid grid-cols-1 gap-md sm:grid-cols-2 lg:grid-cols-4">
      <SummaryCard
        testId="contracts-kpi-total"
        label="Total de contratos"
        value={summary ? summary.total : '—'}
        icon={<FolderOpen className="h-4 w-4" aria-hidden />}
        tone="bg-neutral-100 text-neutral-700"
      />
      <SummaryCard
        testId="contracts-kpi-active"
        label="Ativos"
        value={summary ? summary.active : '—'}
        icon={<CheckCircle2 className="h-4 w-4" aria-hidden />}
        tone="bg-success-50 text-success-700"
      />
      <SummaryCard
        testId="contracts-kpi-awaiting"
        label="Aguardando assinatura"
        value={summary ? summary.awaitingSignature : '—'}
        icon={<Clock className="h-4 w-4" aria-hidden />}
        tone="bg-warning-50 text-warning-700"
      />
      <SummaryCard
        testId="contracts-kpi-receivable"
        label="Saldo a receber"
        value={summary ? brl(summary.receivable) : '—'}
        icon={<Wallet className="h-4 w-4" aria-hidden />}
        tone="bg-primary-50 text-primary-700"
      />
    </div>
  );

  const list = (
    <div className="flex flex-col gap-md">
      {cards}

      <div className="relative max-w-md">
        <Search
          aria-hidden
          className="absolute left-sm top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
        />
        <input
          type="search"
          aria-label="Buscar contratos"
          placeholder="Buscar por nome da noiva ou telefone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="contract-search"
          className="min-h-[40px] w-full rounded-md border border-neutral-200 pl-xl pr-sm text-sm"
        />
      </div>
      <div role="group" aria-label="Filtrar contratos" className="flex flex-wrap gap-xs">
        {FILTERS.map((f) => (
          <Button
            key={f.value}
            type="button"
            size="sm"
            variant={filter === f.value ? 'default' : 'outline'}
            aria-pressed={filter === f.value}
            data-testid={`contract-filter-${f.value}`}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </Button>
        ))}
      </div>

      {canWrite && targets.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-sm rounded-md border border-primary-200 bg-primary-50 p-sm"
          data-testid="contract-bulk-bar"
        >
          <span className="text-sm font-semibold text-neutral-800">
            {targets.length === 1
              ? '1 contrato selecionado'
              : `${targets.length} contratos selecionados`}
          </span>
          {targets.length < selectable.length && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="contract-bulk-select-all"
              onClick={() => setSelected(new Set(selectable.map((c) => c.id)))}
            >
              Selecionar os {selectable.length} sem assinatura
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            data-testid="contract-bulk-mark-signed"
            onClick={() => setBulkOpen(true)}
          >
            Marcar como assinados
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="contract-bulk-clear"
            onClick={() => setSelected(new Set())}
          >
            Limpar seleção
          </Button>
        </div>
      )}

      {error ? (
        <p className="text-sm text-error-600">Não foi possível carregar os contratos.</p>
      ) : loading ? (
        <Skeleton className="h-40 w-full" />
      ) : contracts.length === 0 ? (
        <p className="text-sm text-neutral-600">
          {search.trim() && (data?.contracts ?? []).length > 0
            ? `Nenhum contrato corresponde a "${search.trim()}".`
            : 'Nenhum contrato encontrado.'}
        </p>
      ) : (
        <div className="rounded-lg border border-neutral-200 bg-white">
          <Table data-testid="contracts-table">
            <TableHeader>
              <TableRow>
                {canWrite && (
                  <TableHead className="w-8">
                    {pageSelectable.length > 0 && (
                      <input
                        type="checkbox"
                        aria-label="Selecionar os contratos sem assinatura desta página"
                        data-testid="contract-select-all"
                        checked={pageChecked}
                        ref={(el) => {
                          if (el) el.indeterminate = pageSome && !pageChecked;
                        }}
                        onChange={(e) => togglePage(e.target.checked)}
                      />
                    )}
                  </TableHead>
                )}
                <TableHead>Noiva</TableHead>
                <TableHead>Data do evento</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Pago</TableHead>
                <TableHead className="text-right">Prazo / saldo</TableHead>
                <TableHead>Situação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow
                  key={c.id}
                  className="cursor-pointer"
                  data-testid={`contract-row-${c.id}`}
                  onClick={() => navigate(`/contratos/${c.id}`)}
                >
                  {canWrite && (
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {PENDING_SIGN.has(c.status) && (
                        <input
                          type="checkbox"
                          aria-label={`Selecionar ${c.code}`}
                          data-testid={`contract-select-${c.id}`}
                          checked={selected.has(c.id)}
                          onChange={(e) => toggle(c.id, e.target.checked)}
                        />
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    <Link
                      to={`/contratos/${c.id}`}
                      className="font-semibold text-neutral-900"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {toDisplayName(c.brideName)}
                    </Link>
                    {/* O código é como o contrato é chamado no resto do sistema — recibo,
                        recusa do lote, conversa com a cliente: sai da coluna, não da tela. */}
                    <span className="block text-xs text-neutral-500">{c.code}</span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDateOnly(c.eventDate)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    {brl(c.totalAmount)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    {brl(c.paid)}
                  </TableCell>
                  {/* Prazo e saldo na mesma célula: a pergunta é sempre "quanto falta e
                      até quando", e separados em duas colunas forçam ler de novo. */}
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    <span className="block text-xs text-neutral-500">
                      {formatDateOnly(c.balanceDueDate)}
                    </span>
                    <span className="block font-semibold text-neutral-900">{brl(c.balance)}</span>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-xs">
                      <Badge variant="outline">{CONTRACT_STATUS_LABEL[c.status] ?? c.status}</Badge>
                      {derivedBadges(c).map((b) => (
                        <Badge key={b.label} variant={b.tone}>
                          {b.label}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex flex-wrap items-center justify-between gap-sm border-t border-neutral-200 p-sm">
            <p className="text-xs text-neutral-600" data-testid="contracts-range">
              Mostrando {from + 1}–{from + rows.length} de {contracts.length}{' '}
              {contracts.length === 1 ? 'contrato' : 'contratos'}
            </p>
            {pageCount > 1 && (
              <div className="flex items-center gap-xs">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={current === 1}
                  data-testid="contracts-prev"
                  onClick={() => setPage(current - 1)}
                >
                  Anterior
                </Button>
                <span className="text-xs text-neutral-600" data-testid="contracts-page">
                  Página {current} de {pageCount}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={current === pageCount}
                  data-testid="contracts-next"
                  onClick={() => setPage(current + 1)}
                >
                  Próxima
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Contratos"
        cta={
          canWrite ? (
            <Button
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set('novo', '1');
                setParams(next);
              }}
              data-testid="new-contract"
            >
              <Plus className="mr-xs h-4 w-4" aria-hidden="true" />
              Novo contrato
            </Button>
          ) : undefined
        }
      />
      {!canRead ? (
        <p className="rounded-md border border-neutral-200 bg-white p-md text-sm text-neutral-600">
          Você não tem acesso aos contratos.
        </p>
      ) : canSettings ? (
        <Tabs defaultValue={tabFromParam(params.get('aba'))}>
          <TabsList>
            <TabsTrigger value="contracts">Contratos</TabsTrigger>
            <TabsTrigger value="settings">Configurações</TabsTrigger>
            <TabsTrigger value="integrations">Integrações</TabsTrigger>
          </TabsList>
          <TabsContent value="contracts">{list}</TabsContent>
          <TabsContent value="settings">
            <ContractSettingsTab />
          </TabsContent>
          <TabsContent value="integrations">
            <ContractIntegrationsTab />
          </TabsContent>
        </Tabs>
      ) : (
        list
      )}

      {canWrite && bulkOpen && (
        <MarkSignedBulkDialog
          open
          targets={targets}
          onOpenChange={(o) => setBulkOpen(o)}
          onDone={(ids) => {
            setSelected((prev) => {
              const next = new Set(prev);
              for (const id of ids) next.delete(id);
              return next;
            });
            void refetch();
            void refetchSummary();
          }}
        />
      )}
      {canWrite && !groupParam && newParam && (
        <ContractFormDialog
          open
          onOpenChange={(o) => {
            if (!o) closeForm();
          }}
        />
      )}
      {canWrite && groupParam && (
        <ContractFormDialog
          open
          groupId={groupParam}
          onOpenChange={(o) => {
            if (!o) closeForm();
          }}
        />
      )}
    </div>
  );
}
