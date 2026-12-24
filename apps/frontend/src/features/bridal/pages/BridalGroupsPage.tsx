import { useEffect, useState } from 'react';
import { useQuery } from '@apollo/client';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { matchesNameOrPhone } from '@/lib/search-text';
import { toIsoLocal } from '@/lib/month-grid';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BridalGroupsQuery, type BridalGroupsResult } from '../api/bridal.api';
import { useBridalPermission } from '../bridal-permissions';
import { BridalGroupFormDialog } from '../components/BridalGroupFormDialog';
import {
  CONTRACT_STATUS_LABEL,
  GROUP_STATUS_LABEL,
  LOCATION_LABEL,
  ROLE_LABEL,
  formatEventDate,
} from '../lib/bridal-labels';

/** Dez por página, como na lista de contratos. */
const PAGE_SIZE = 10;

export function BridalGroupsPage() {
  const navigate = useNavigate();
  const canWrite = useBridalPermission('bridal.write');
  const [status, setStatus] = useState('active');
  // Quick 261218-ngp: a lista abre no que ainda vai acontecer. Passado só com o piso
  // ("Evento de") puxado para trás — à mão ou pelo botão "Ver anteriores".
  const hoje = toIsoLocal(new Date());
  const [from, setFrom] = useState(() => toIsoLocal(new Date()));
  const [to, setTo] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [onlyPendingAssistant, setOnlyPendingAssistant] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, loading, error } = useQuery<BridalGroupsResult>(BridalGroupsQuery, {
    variables: { status: status || null, from: from || null, to: to || null },
    fetchPolicy: 'cache-and-network',
  });
  /** Piso na data de hoje: sem ele a lista mostra também os eventos já passados. */
  const comAnteriores = from === '' || from < hoje;
  const allGroups = data?.bridalGroups ?? [];
  const byAssistant = allGroups.filter((g) => !onlyPendingAssistant || g.assistantPending);
  const groups = byAssistant.filter((g) =>
    matchesNameOrPhone(
      [g.name, g.responsibleName, g.contractCode, ...g.members.map((m) => m.clientName)],
      g.members.map((m) => m.clientPhone),
      search,
    ),
  );

  // A página vale para o que está na tela: mexer em filtro ou busca volta para a
  // primeira, senão a pessoa fica numa página 4 que deixou de existir.
  useEffect(() => {
    setPage(1);
  }, [status, from, to, onlyPendingAssistant, search]);

  const pageCount = Math.max(1, Math.ceil(groups.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const fromIndex = (current - 1) * PAGE_SIZE;
  const rows = groups.slice(fromIndex, fromIndex + PAGE_SIZE);

  return (
    <div>
      <PageHeader
        title="Grupos de noivas"
        cta={
          canWrite ? (
            <Button onClick={() => setFormOpen(true)} data-testid="new-group">
              <Plus className="mr-xs h-4 w-4" aria-hidden="true" />
              Novo grupo
            </Button>
          ) : undefined
        }
      />

      <div className="mb-md flex flex-wrap items-end gap-md">
        {/* A busca entra na faixa dos filtros, como em Contratos. Aqui ela ganha rótulo:
            os vizinhos são campos rotulados, e um campo solto no meio deles lê como erro. */}
        <div className="min-w-[220px] flex-1 sm:max-w-xs">
          <Label className="text-xs font-semibold text-neutral-700" htmlFor="group-search">
            Buscar
          </Label>
          <div className="relative mt-xs">
            <Search
              aria-hidden
              className="absolute left-sm top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            />
            <input
              id="group-search"
              type="search"
              aria-label="Buscar grupos"
              placeholder="Buscar por nome da noiva ou telefone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              data-testid="group-search"
              className="min-h-[40px] w-full rounded-md border border-neutral-200 pl-xl pr-sm text-sm"
            />
          </div>
        </div>
        <div>
          <Label className="text-xs font-semibold text-neutral-700" htmlFor="grp-status">
            Status
          </Label>
          <select
            id="grp-status"
            data-testid="grp-status"
            className="mt-xs block rounded-md border border-neutral-200 px-sm py-xs text-sm bg-white"
            value={status}
            onChange={(e) => {
              const next = e.target.value;
              setStatus(next);
              // Concluído e cancelado são eventos que já passaram: com o piso de hoje
              // a lista viria vazia.
              if (next === 'completed' || next === 'cancelled') setFrom('');
            }}
          >
            <option value="active">Ativos</option>
            <option value="completed">Concluídos</option>
            <option value="cancelled">Cancelados</option>
            <option value="">Todos</option>
          </select>
        </div>
        <div>
          <Label className="text-xs font-semibold text-neutral-700" htmlFor="grp-from">
            Evento de
          </Label>
          <Input
            id="grp-from"
            type="date"
            className="mt-xs"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>
        <div>
          <Label className="text-xs font-semibold text-neutral-700" htmlFor="grp-to">
            até
          </Label>
          <Input
            id="grp-to"
            type="date"
            className="mt-xs"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-xs pb-xs">
          <input
            id="grp-no-assistant"
            data-testid="grp-no-assistant"
            type="checkbox"
            className="h-4 w-4"
            checked={onlyPendingAssistant}
            onChange={(e) => setOnlyPendingAssistant(e.target.checked)}
          />
          <Label className="text-xs font-semibold text-neutral-700" htmlFor="grp-no-assistant">
            Sem assistente
          </Label>
        </div>
        <div className="pb-xs">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="grp-past-toggle"
            onClick={() => setFrom(comAnteriores ? hoje : '')}
          >
            {comAnteriores ? 'Só de hoje em diante' : 'Ver anteriores'}
          </Button>
        </div>
      </div>

      <p className="mb-md text-sm text-neutral-600" data-testid="grp-date-hint">
        {comAnteriores
          ? 'Mostrando também eventos já passados.'
          : from === hoje
            ? 'Mostrando eventos de hoje em diante; para ver os antigos, recue a data em "Evento de".'
            : `Mostrando eventos a partir de ${formatEventDate(from)}.`}
      </p>

      {error && (
        <p role="alert" className="text-sm text-error">
          Não foi possível carregar os grupos.
        </p>
      )}
      {loading && !data && <Skeleton className="h-40 w-full" />}
      {data && groups.length === 0 && (
        <p className="text-sm text-neutral-600" data-testid="groups-empty">
          {search.trim()
            ? `Nenhum grupo corresponde a "${search.trim()}"${
                comAnteriores ? '' : ' de hoje em diante'
              }.`
            : onlyPendingAssistant && allGroups.length > 0
              ? 'Nenhuma noiva sem assistente.'
              : comAnteriores
                ? 'Nenhum grupo de noivas ainda.'
                : 'Nenhum grupo de hoje em diante.'}
        </p>
      )}

      {groups.length > 0 && (
        <div className="rounded-lg border border-neutral-200 bg-white">
          <Table data-testid="groups-table">
            <TableHeader>
              <TableRow>
                {/* Larguras declaradas: sem elas as duas primeiras colunas ficavam com
                    toda a folga e as quatro últimas se espremiam no canto. */}
                <TableHead className="w-[24%]">Grupo</TableHead>
                <TableHead className="w-[14%]">Data do evento</TableHead>
                <TableHead className="w-[16%]">Local</TableHead>
                {/* Daqui para a direita é o bloco de número e estado, como em Contratos:
                    número solto no meio das colunas de texto puxava o olho para um vão. */}
                <TableHead className="w-[10%] text-right">Pessoas</TableHead>
                <TableHead className="w-[14%] text-right">Status</TableHead>
                <TableHead className="w-[22%] text-right">Contrato</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((g) => {
                const bride = g.members.find((m) => m.role === 'bride');
                return (
                  <TableRow
                    key={g.id}
                    className="cursor-pointer"
                    data-testid={`group-row-${g.id}`}
                    onClick={() => navigate(`/noivas/${g.id}`)}
                  >
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-xs">
                        <Link
                          to={`/noivas/${g.id}`}
                          className="font-semibold text-neutral-900"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {g.name}
                        </Link>
                        {g.status === 'active' && g.unscheduledServiceCount > 0 && (
                          <Badge variant="warning" data-testid={`group-unscheduled-${g.id}`}>
                            {g.unscheduledServiceCount === 1
                              ? '1 serviço sem agendar'
                              : `${g.unscheduledServiceCount} serviços sem agendar`}
                          </Badge>
                        )}
                        {g.status === 'active' && g.assistantPending && (
                          <Badge
                            variant="outline"
                            className="border-warning-500"
                            data-testid={`badge-no-assistant-${g.id}`}
                          >
                            Sem assistente
                          </Badge>
                        )}
                      </div>
                      {/* A noiva desce para a segunda linha, como o código em Contratos:
                          o nome do grupo já é o que se procura, e a coluna separada só
                          repetia a mesma pessoa. */}
                      <span className="block text-xs text-neutral-500">
                        {bride?.clientName ?? ROLE_LABEL.bride}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatEventDate(g.eventDate)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {LOCATION_LABEL[g.locationKind] ?? g.locationKind}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{g.members.length}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      {GROUP_STATUS_LABEL[g.status] ?? g.status}
                    </TableCell>
                    <TableCell className="text-right">
                      {g.contractCode ? (
                        <Badge variant="outline">
                          {g.contractCode}
                          {g.contractStatus
                            ? ` — ${CONTRACT_STATUS_LABEL[g.contractStatus] ?? g.contractStatus}`
                            : ''}
                        </Badge>
                      ) : g.contractNotRequired ? (
                        // Dispensado: não é pendência, é escolha (quick 261217-gsc).
                        <span
                          className="text-neutral-600"
                          title={g.contractNotRequiredReason ?? undefined}
                        >
                          Fora do sistema
                        </span>
                      ) : (
                        <span className="text-warning-700">Sem contrato</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          <div className="flex flex-wrap items-center justify-between gap-sm border-t border-neutral-200 p-sm">
            <p className="text-xs text-neutral-600" data-testid="groups-range">
              Mostrando {fromIndex + 1}–{fromIndex + rows.length} de {groups.length}{' '}
              {groups.length === 1 ? 'grupo' : 'grupos'}
            </p>
            {pageCount > 1 && (
              <div className="flex items-center gap-xs">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={current === 1}
                  data-testid="groups-prev"
                  onClick={() => setPage(current - 1)}
                >
                  Anterior
                </Button>
                <span className="text-xs text-neutral-600" data-testid="groups-page">
                  Página {current} de {pageCount}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={current === pageCount}
                  data-testid="groups-next"
                  onClick={() => setPage(current + 1)}
                >
                  Próxima
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {formOpen && (
        <BridalGroupFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          onSaved={(g) => navigate(`/noivas/${g.id}`)}
        />
      )}
    </div>
  );
}
