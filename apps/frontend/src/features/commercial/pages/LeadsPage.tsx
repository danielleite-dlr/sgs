import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Link, useNavigate } from 'react-router-dom';
import { Kanban, Pencil, Phone, Plus, Search, Trash2, Upload, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmByNameDialog } from '@/components/ui/confirm-by-name-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useMediaQuery } from '@/lib/use-media-query';
import {
  CommercialAssigneesQuery,
  CommercialLeadsQuery,
  CommercialStagesQuery,
  DeleteCommercialLeadMutation,
  type CommercialLead,
  type CommercialMember,
  type CommercialOkPayload,
  type CommercialStage,
} from '../api/leads.api';
import { useCommercialAccess } from '../commercial-permissions';
import { DealFormDialog } from '../components/DealFormDialog';
import { LeadFormDialog } from '../components/LeadFormDialog';
import { LeadImportDialog } from '../components/LeadImportDialog';
import { PillGroup } from '../components/pipeline/PeriodChips';
import { SOURCE_OPTIONS, firstError, formatDateTime, sourceLabel } from '../lib/commercial-labels';
import { initials, sortStages } from '../lib/pipeline';

const PAGE_SIZE = 50;
const SELECT_CLASS =
  'min-h-[36px] rounded-md border border-neutral-200 bg-white px-sm text-sm text-neutral-800';

/** Selo da etapa com fundo na cor da etapa (~13% de opacidade). */
function StageBadge({ name, color }: { name: string; color: string }) {
  return (
    <span
      className="inline-flex max-w-full items-center truncate rounded-full px-sm py-[1px] text-xs font-semibold"
      style={{ backgroundColor: `${color}22`, color }}
    >
      {name}
    </span>
  );
}

export function LeadsPage() {
  const navigate = useNavigate();
  const { isManager } = useCommercialAccess();
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('');
  const [stageId, setStageId] = useState('');
  const [assignee, setAssignee] = useState(''); // '' todos, 'none' sem responsável, id
  const [offset, setOffset] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<CommercialLead | null>(null);
  const [newDealLead, setNewDealLead] = useState<CommercialLead | null>(null);
  const dealSaved = useRef(false);
  const [toDelete, setToDelete] = useState<CommercialLead | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setOffset(0);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data, loading, error, refetch } = useQuery<{
    commercialLeads: { items: CommercialLead[]; total: number };
  }>(CommercialLeadsQuery, {
    variables: {
      filter: {
        search: search || null,
        source: source || null,
        stageId: stageId || null,
        assigneeMemberId: isManager && assignee && assignee !== 'none' ? assignee : null,
        unassigned: isManager && assignee === 'none' ? true : null,
        limit: PAGE_SIZE,
        offset,
      },
    },
    fetchPolicy: 'cache-and-network',
  });
  const { data: stagesData } = useQuery<{ commercialStages: CommercialStage[] }>(
    CommercialStagesQuery,
  );
  const { data: membersData } = useQuery<{ commercialAssignees: CommercialMember[] }>(
    CommercialAssigneesQuery,
    { skip: !isManager },
  );
  const [deleteLead, { loading: deleting }] = useMutation<{
    deleteCommercialLead: CommercialOkPayload;
  }>(DeleteCommercialLeadMutation);

  const leads = data?.commercialLeads.items ?? [];
  const total = data?.commercialLeads.total ?? 0;
  const openStages = sortStages(stagesData?.commercialStages ?? []).filter((s) => s.kind === 'open');
  const members = membersData?.commercialAssignees ?? [];

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleteError(null);
    try {
      const res = await deleteLead({ variables: { id: toDelete.id } });
      const p = res.data?.deleteCommercialLead;
      if (!p?.ok) {
        setDeleteError(firstError(p?.errors, 'Não foi possível excluir o lead.'));
        return;
      }
      toast.success('Lead excluído.');
      setToDelete(null);
      void refetch();
    } catch {
      setDeleteError('Não foi possível excluir o lead.');
    }
  }

  const rowActions = (l: CommercialLead) => (
    <div className="flex items-center justify-end gap-xs" onClick={(e) => e.stopPropagation()}>
      {l.activeDeal && (
        <Link
          to={`/comercial/pipeline?negocio=${l.activeDeal.id}`}
          aria-label={`Abrir negócio de ${l.fullName} no Pipeline`}
          title="Abrir no Pipeline"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-primary-700"
        >
          <Kanban className="h-4 w-4" />
        </Link>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-9 w-9"
        aria-label={`Editar ${l.fullName}`}
        title="Editar lead"
        onClick={() => setEditing(l)}
      >
        <Pencil className="h-4 w-4" />
      </Button>
      {isManager && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 hover:text-error-700"
          aria-label={`Excluir ${l.fullName}`}
          title="Excluir lead"
          onClick={() => setToDelete(l)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
    </div>
  );

  return (
    <div>
      <div className="mb-md flex flex-wrap items-start justify-between gap-sm">
        <div>
          <h1 className="font-serif text-headline-lg text-neutral-800">Leads</h1>
          <p className="text-sm text-neutral-600">Gerencie sua base de contatos e histórico.</p>
        </div>
        <div className="flex flex-wrap gap-xs">
          <Button type="button" variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="mr-xs h-4 w-4" aria-hidden />
            Importar planilha
          </Button>
          <Button type="button" onClick={() => setFormOpen(true)}>
            <Plus className="mr-xs h-4 w-4" aria-hidden />
            Novo lead
          </Button>
        </div>
      </div>

      <div className="mb-md space-y-sm rounded-lg border border-neutral-200 bg-white p-md">
        <div className="flex flex-wrap items-center gap-sm">
          <div className="relative min-w-[220px] max-w-md flex-1">
            <Search aria-hidden className="absolute left-sm top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              id="lead-search"
              type="search"
              aria-label="Buscar"
              placeholder="Buscar por nome ou telefone..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="min-h-[40px] w-full rounded-md border border-neutral-200 pl-xl pr-sm text-sm"
            />
          </div>
          <select
            aria-label="Origem"
            className={SELECT_CLASS}
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setOffset(0);
            }}
          >
            <option value="">Todas as origens</option>
            {SOURCE_OPTIONS.map((o) => (
              <option key={o.code} value={o.code}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        {openStages.length > 0 && (
          <div className="flex flex-wrap items-center gap-xs">
            <span className="text-xs font-semibold text-neutral-600">Etapa:</span>
            <div>
              <PillGroup
                label="Etapa"
                toggleable
                allLabel="Todas"
                options={openStages.map((s) => ({ code: s.id, label: s.name }))}
                value={stageId}
                onChange={(v) => {
                  setStageId(v);
                  setOffset(0);
                }}
              />
            </div>
          </div>
        )}
        {isManager && (
          <div className="flex flex-wrap items-center gap-xs">
            <span className="text-xs font-semibold text-neutral-600">Responsável:</span>
            <PillGroup
              label="Responsável"
              toggleable
              allLabel="Todos"
              options={[
                ...members.map((m) => ({ code: m.id, label: m.displayName })),
                { code: 'none', label: 'Sem responsável' },
              ]}
              value={assignee}
              onChange={(v) => {
                setAssignee(v);
                setOffset(0);
              }}
            />
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="mb-md text-sm text-error-700">
          Não foi possível carregar os leads.
        </p>
      )}
      {loading && !data && <Skeleton className="h-40 w-full" />}
      {data && leads.length === 0 && (
        <div className="flex flex-col items-center gap-xs rounded-lg border border-dashed border-neutral-200 bg-white py-2xl text-center">
          <Search className="h-8 w-8 text-neutral-300" aria-hidden />
          <p className="font-semibold text-neutral-700">Nenhum lead encontrado</p>
          <p className="text-sm text-neutral-500">
            Tente buscar por outro termo ou adicione um novo lead.
          </p>
        </div>
      )}

      {leads.length > 0 && isDesktop && (
        <div className="overflow-hidden rounded-lg border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs font-semibold uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-md py-sm">Lead</th>
                <th className="px-md py-sm">Contato</th>
                <th className="px-md py-sm">Funil</th>
                <th className="px-md py-sm">Origem</th>
                <th className="px-md py-sm">Última interação</th>
                <th className="px-md py-sm text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {leads.map((l) => (
                <tr
                  key={l.id}
                  className="cursor-pointer hover:bg-neutral-50"
                  onClick={() => navigate(`/comercial/leads/${l.id}`)}
                >
                  <td className="px-md py-sm">
                    <div className="flex items-center gap-sm">
                      <span
                        aria-hidden
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-bold text-primary-700"
                      >
                        {initials(l.fullName)}
                      </span>
                      <div className="min-w-0">
                        <Link
                          to={`/comercial/leads/${l.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="block truncate font-semibold text-neutral-900 hover:underline"
                        >
                          {l.fullName}
                        </Link>
                        {l.email && <p className="truncate text-xs text-neutral-500">{l.email}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-md py-sm text-neutral-700">
                    <span className="inline-flex items-center gap-xs">
                      <Phone className="h-3.5 w-3.5 text-neutral-400" aria-hidden />
                      {l.phone ?? '—'}
                    </span>
                  </td>
                  <td className="px-md py-sm">
                    {l.activeDeal ? (
                      <div className="min-w-0">
                        <StageBadge name={l.activeDeal.stageName} color={l.activeDeal.stageColor} />
                        <p className="mt-[2px] flex items-center gap-[2px] truncate text-xs text-neutral-500">
                          <UserRound className="h-3 w-3" aria-hidden />
                          {l.activeDeal.assigneeName ?? 'Sem responsável'}
                        </p>
                      </div>
                    ) : (
                      <span className="text-neutral-400">—</span>
                    )}
                  </td>
                  <td className="px-md py-sm text-neutral-700">{sourceLabel(l.source)}</td>
                  <td className="px-md py-sm tabular-nums text-neutral-700">
                    {formatDateTime(l.lastInteractionAt)}
                  </td>
                  <td className="px-md py-sm">{rowActions(l)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {leads.length > 0 && !isDesktop && (
        <ul className="space-y-sm">
          {leads.map((l) => (
            <li key={l.id} className="rounded-lg border border-neutral-200 bg-white p-md">
              <div className="flex items-start gap-sm">
                <span
                  aria-hidden
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-bold text-primary-700"
                >
                  {initials(l.fullName)}
                </span>
                <Link to={`/comercial/leads/${l.id}`} className="min-w-0 flex-1">
                  <p className="break-words font-semibold text-neutral-900">{l.fullName}</p>
                  <p className="text-sm text-neutral-600">{l.phone ?? l.email ?? '—'}</p>
                  <div className="mt-xs flex flex-wrap items-center gap-xs">
                    {l.activeDeal && (
                      <StageBadge name={l.activeDeal.stageName} color={l.activeDeal.stageColor} />
                    )}
                    <span className="text-xs text-neutral-500">{sourceLabel(l.source)}</span>
                  </div>
                </Link>
                {rowActions(l)}
              </div>
            </li>
          ))}
        </ul>
      )}

      {total > PAGE_SIZE && (
        <div className="mt-md flex items-center justify-between gap-sm">
          <Button
            type="button"
            variant="outline"
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
          >
            Anterior
          </Button>
          <span className="text-sm text-neutral-600">
            {offset + 1}–{Math.min(offset + PAGE_SIZE, total)} de {total}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={offset + PAGE_SIZE >= total}
            onClick={() => setOffset(offset + PAGE_SIZE)}
          >
            Próxima
          </Button>
        </div>
      )}

      {formOpen && (
        <LeadFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          onSaved={(l) => {
            // Como no Atimos: o lead novo já entra no funil (abre o negócio em seguida).
            setFormOpen(false);
            setNewDealLead(l);
          }}
        />
      )}
      {newDealLead && (
        <DealFormDialog
          open
          onOpenChange={(o) => {
            if (o) return;
            const id = newDealLead.id;
            setNewDealLead(null);
            // Fechou sem criar o negócio: vai para a ficha do lead.
            if (!dealSaved.current) navigate(`/comercial/leads/${id}`);
            dealSaved.current = false;
          }}
          leadId={newDealLead.id}
          defaultSource={newDealLead.source}
          onSaved={(deal) => {
            dealSaved.current = true;
            navigate(`/comercial/pipeline?negocio=${deal.id}`);
          }}
        />
      )}
      {editing && (
        <LeadFormDialog
          open
          onOpenChange={(o) => !o && setEditing(null)}
          lead={editing}
          onSaved={() => {
            setEditing(null);
            void refetch();
          }}
        />
      )}
      {isManager && (
        <ConfirmByNameDialog
          open={toDelete !== null}
          onOpenChange={(o) => {
            if (!o) {
              setToDelete(null);
              setDeleteError(null);
            }
          }}
          title={`Excluir ${toDelete?.fullName ?? ''}?`}
          description="O lead sai da lista e dos relatórios. Os negócios e o histórico ficam preservados."
          expectedName={toDelete?.fullName ?? ''}
          confirmLabel="Excluir lead"
          loading={deleting}
          error={deleteError}
          onConfirm={() => void confirmDelete()}
        />
      )}
      <LeadImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={() => void refetch()}
      />
    </div>
  );
}
