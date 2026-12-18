import { useState } from 'react';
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

      <div className="relative mb-md max-w-md">
        <Search
          aria-hidden
          className="absolute left-sm top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
        />
        <input
          type="search"
          aria-label="Buscar grupos"
          placeholder="Buscar por nome da noiva ou telefone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="group-search"
          className="min-h-[40px] w-full rounded-md border border-neutral-200 pl-xl pr-sm text-sm"
        />
      </div>

      <div className="mb-md flex flex-wrap items-end gap-md">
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
        <div className="overflow-x-auto rounded-md border border-neutral-200">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs text-neutral-700">
              <tr>
                <th className="p-sm">Grupo</th>
                <th className="p-sm">Data do evento</th>
                <th className="p-sm">Noiva</th>
                <th className="p-sm">Pessoas</th>
                <th className="p-sm">Local</th>
                <th className="p-sm">Status</th>
                <th className="p-sm">Contrato</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => {
                const bride = g.members.find((m) => m.role === 'bride');
                return (
                  <tr
                    key={g.id}
                    className="border-t border-neutral-200 hover:bg-neutral-50"
                    data-testid={`group-row-${g.id}`}
                  >
                    <td className="p-sm font-semibold">
                      <Link
                        to={`/noivas/${g.id}`}
                        className="text-primary-700 underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2"
                      >
                        {g.name}
                      </Link>
                      {g.status === 'active' && g.unscheduledServiceCount > 0 && (
                        <Badge
                          variant="warning"
                          className="ml-xs"
                          data-testid={`group-unscheduled-${g.id}`}
                        >
                          {g.unscheduledServiceCount === 1
                            ? '1 serviço sem agendar'
                            : `${g.unscheduledServiceCount} serviços sem agendar`}
                        </Badge>
                      )}
                      {g.status === 'active' && g.assistantPending && (
                        <Badge
                          variant="outline"
                          className="ml-xs border-warning-500"
                          data-testid={`badge-no-assistant-${g.id}`}
                        >
                          Sem assistente
                        </Badge>
                      )}
                    </td>
                    <td className="p-sm">{formatEventDate(g.eventDate)}</td>
                    <td className="p-sm">{bride?.clientName ?? ROLE_LABEL.bride}</td>
                    <td className="p-sm">{g.members.length}</td>
                    <td className="p-sm">{LOCATION_LABEL[g.locationKind] ?? g.locationKind}</td>
                    <td className="p-sm">{GROUP_STATUS_LABEL[g.status] ?? g.status}</td>
                    <td className="p-sm">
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
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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
