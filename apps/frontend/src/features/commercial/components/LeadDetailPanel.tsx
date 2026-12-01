import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Calendar,
  Kanban,
  Mail,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  Plus,
  Trash2,
  UserRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmByNameDialog } from '@/components/ui/confirm-by-name-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  AssignCommercialDealMutation,
  CreateCommercialInteractionMutation,
  MoveCommercialDealMutation,
  type CommercialDealPayload,
  type CommercialInteractionPayload,
} from '../api/deals.api';
import {
  CommercialAssigneesQuery,
  CommercialLeadQuery,
  CommercialStagesQuery,
  DeleteCommercialLeadMutation,
  type CommercialDeal,
  type CommercialLead,
  type CommercialMember,
  type CommercialOkPayload,
  type CommercialStage,
} from '../api/leads.api';
import { useCommercialAccess } from '../commercial-permissions';
import {
  KIND_LABEL,
  firstError,
  formatMoney,
  formatYmd,
  sourceLabel,
  whatsAppChatUrl,
} from '../lib/commercial-labels';
import { initials, sortStages } from '../lib/pipeline';
import type { LogInteraction } from './deal-sheet/ContactLogSections';
import { DealRecordTab } from './deal-sheet/DealRecordTab';
import { DealRemindersList, QuickReminderForm } from './deal-sheet/DealReminders';
import { useLeadReminders } from './deal-sheet/use-lead-reminders';
import { DealFormDialog } from './DealFormDialog';
import { InteractionFormDialog } from './InteractionFormDialog';
import { LeadFormDialog } from './LeadFormDialog';

const SELECT_CLASS =
  'min-h-[40px] rounded-md border border-neutral-200 bg-white px-sm text-sm text-neutral-800';
const CARD = 'rounded-lg border border-neutral-200 bg-white p-md';
const SECTION_TITLE = 'font-serif text-lg font-semibold text-neutral-800';

function Indicator({
  icon,
  label,
  value,
  strong,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="rounded-md border border-neutral-200 px-sm py-xs">
      <dt className="flex items-center gap-xs text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
        {icon}
        {label}
      </dt>
      <dd className={cn('mt-[2px] text-sm', strong ? 'font-bold text-success-700' : 'text-neutral-900')}>
        {value}
      </dd>
    </div>
  );
}

function DealCard({
  deal,
  stages,
  assignees,
  isManager,
  canWin,
  onEdit,
  onChanged,
}: {
  deal: CommercialDeal;
  stages: CommercialStage[];
  assignees: CommercialMember[];
  isManager: boolean;
  canWin: boolean;
  onEdit: () => void;
  onChanged: () => void;
}) {
  const [moveDeal] = useMutation<{ moveCommercialDeal: CommercialDealPayload }>(
    MoveCommercialDealMutation,
  );
  const [assignDeal] = useMutation<{ assignCommercialDeal: CommercialDealPayload }>(
    AssignCommercialDealMutation,
  );
  const isOpen = deal.stage.kind === 'open';
  const openStages = sortStages(stages).filter((s) => s.kind === 'open');
  const q = `/comercial/pipeline?negocio=${deal.id}`;
  const title = KIND_LABEL[deal.kind] ?? deal.kind;

  async function move(stageId: string) {
    const res = await moveDeal({ variables: { id: deal.id, stageId } });
    const p = res.data?.moveCommercialDeal;
    if (p?.errors.length) toast.error(firstError(p.errors, 'Não foi possível mover.'));
    else {
      toast.success('Negócio movido de etapa.');
      onChanged();
    }
  }
  async function assign(memberId: string) {
    const res = await assignDeal({
      variables: { id: deal.id, assigneeMemberId: memberId || null },
    });
    const p = res.data?.assignCommercialDeal;
    if (p?.errors.length) toast.error(firstError(p.errors, 'Não foi possível trocar o responsável.'));
    else onChanged();
  }

  return (
    <li
      className="rounded-lg border border-neutral-200 border-l-4 bg-white p-md"
      style={{ borderLeftColor: deal.stage.color }}
      data-testid={`deal-${deal.id}`}
    >
      <div className="flex flex-wrap items-center gap-xs">
        <h3 className="font-serif text-base font-semibold text-neutral-800">
          {title}
          {deal.beneficiaryName ? ` — ${deal.beneficiaryName}` : ''}
        </h3>
        <span
          className="rounded-full px-sm py-[1px] text-xs font-semibold"
          style={{ backgroundColor: `${deal.stage.color}22`, color: deal.stage.color }}
        >
          {deal.stage.name}
        </span>
        {deal.overdue && <Badge variant="destructive">Atrasado</Badge>}
      </div>

      <dl className="mt-sm grid grid-cols-2 gap-xs sm:grid-cols-4">
        <Indicator
          icon={<span aria-hidden>R$</span>}
          label="Valor do contrato"
          value={formatMoney(deal.finalAmount)}
          strong
        />
        <Indicator
          icon={<Calendar className="h-3 w-3" aria-hidden />}
          label="Data do evento"
          value={formatYmd(deal.eventDate)}
        />
        <Indicator
          icon={<Package className="h-3 w-3" aria-hidden />}
          label="Pacote"
          value={deal.packageName ?? deal.package?.name ?? '—'}
        />
        <Indicator
          icon={<UserRound className="h-3 w-3" aria-hidden />}
          label="Responsável"
          value={deal.assignee?.displayName ?? 'Sem responsável'}
        />
      </dl>
      {(deal.location || Number(deal.discountAmount) > 0) && (
        <p className="mt-xs text-xs text-neutral-600">
          {deal.location ? `Local: ${deal.location}` : ''}
          {deal.location && Number(deal.discountAmount) > 0 ? ' · ' : ''}
          {Number(deal.discountAmount) > 0 ? `Desconto: ${formatMoney(deal.discountAmount)}` : ''}
        </p>
      )}

      <div className="mt-md flex flex-wrap items-center gap-sm">
        {isOpen && (
          <select
            aria-label="Mover para a etapa"
            className={SELECT_CLASS}
            value={deal.stage.id}
            onChange={(e) => void move(e.target.value)}
          >
            {openStages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
        {isOpen && isManager && (
          <select
            aria-label="Responsável"
            className={SELECT_CLASS}
            value={deal.assignee?.id ?? ''}
            onChange={(e) => void assign(e.target.value)}
          >
            <option value="">Sem responsável</option>
            {assignees.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
        )}
        <Button asChild variant="outline" className="h-10 shrink-0">
          <Link to={q}>
            <Kanban className="mr-xs h-4 w-4" aria-hidden />
            Abrir no Pipeline
          </Link>
        </Button>
        {isOpen && (
          <Button type="button" variant="outline" className="h-10 shrink-0" onClick={onEdit}>
            Editar
          </Button>
        )}
        {isOpen && canWin && (
          <Button asChild variant="outline" className="h-10 shrink-0">
            <Link to={`${q}&acao=ganhar`}>Marcar ganho</Link>
          </Button>
        )}
        {isOpen && (
          <Button asChild variant="outline" className="h-10 shrink-0">
            <Link to={`${q}&acao=perder`}>Marcar perdido</Link>
          </Button>
        )}
      </div>
    </li>
  );
}

interface Props {
  leadId: string;
  /** Chamado após excluir o lead. */
  onDeleted?: () => void;
}

/** Ficha do lead (rota /comercial/leads/:id), no modelo do perfil de cliente do Atimos. */
export function LeadDetailPanel({ leadId, onDeleted }: Props) {
  const { isManager, canWin } = useCommercialAccess();
  const [editOpen, setEditOpen] = useState(false);
  const [dealForm, setDealForm] = useState<{ open: boolean; deal?: CommercialDeal }>({
    open: false,
  });
  const [interactionOpen, setInteractionOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { data, loading, refetch } = useQuery<{ commercialLead: CommercialLead | null }>(
    CommercialLeadQuery,
    { variables: { id: leadId, limit: 100 }, fetchPolicy: 'cache-and-network', skip: !leadId },
  );
  const { data: stagesData } = useQuery<{ commercialStages: CommercialStage[] }>(
    CommercialStagesQuery,
  );
  const { data: assigneesData } = useQuery<{ commercialAssignees: CommercialMember[] }>(
    CommercialAssigneesQuery,
    { skip: !isManager },
  );
  const reminders = useLeadReminders(leadId);
  const [deleteLead, { loading: deleting }] = useMutation<{
    deleteCommercialLead: CommercialOkPayload;
  }>(DeleteCommercialLeadMutation);
  const [createInteraction] = useMutation<{
    createCommercialInteraction: CommercialInteractionPayload;
  }>(CreateCommercialInteractionMutation);

  const lead = data?.commercialLead ?? null;
  const stages = stagesData?.commercialStages ?? [];
  const assignees = assigneesData?.commercialAssignees ?? [];

  if (loading && !data) return <Skeleton className="h-40 w-full" />;
  if (!lead) {
    return (
      <div>
        <h1 className="mb-sm font-serif text-headline-lg text-neutral-800">Lead não encontrado</h1>
        <Link to="/comercial/leads" className="text-sm font-semibold text-primary underline">
          Voltar para a lista de leads
        </Link>
      </div>
    );
  }

  const deals = lead.deals ?? [];
  const openDeals = deals.filter((d) => d.status === 'open');
  const singleOpen = openDeals.length === 1 ? openDeals[0]!.id : null;
  const entries = [...(lead.interactions ?? [])].sort(
    (a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
  );
  const wa = whatsAppChatUrl(lead.phone);
  const reload = () => {
    void refetch();
    reminders.reload();
  };

  const logNote: LogInteraction = async (type, notes) => {
    try {
      const res = await createInteraction({
        variables: { input: { leadId: lead.id, dealId: singleOpen, type, notes } },
      });
      const p = res.data?.createCommercialInteraction;
      if (!p?.interaction) {
        toast.error(firstError(p?.errors, 'Não foi possível registrar.'));
        return false;
      }
      toast.success('Nota registrada.');
      reload();
      return true;
    } catch {
      toast.error('Não foi possível registrar. Tente novamente.');
      return false;
    }
  };

  async function confirmDelete() {
    setDeleteError(null);
    try {
      const res = await deleteLead({ variables: { id: leadId } });
      const p = res.data?.deleteCommercialLead;
      if (!p?.ok) {
        setDeleteError(firstError(p?.errors, 'Não foi possível excluir o lead.'));
        return;
      }
      toast.success('Lead excluído.');
      setDeleteOpen(false);
      onDeleted?.();
    } catch {
      setDeleteError('Não foi possível excluir o lead.');
    }
  }

  return (
    <div>
      <header className="mb-md flex flex-wrap items-center gap-sm">
        <Link
          to="/comercial/leads"
          aria-label="Voltar para a lista de leads"
          className="inline-flex h-10 w-10 items-center justify-center rounded-md text-neutral-600 hover:bg-neutral-100"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-serif text-headline-lg text-neutral-800">{lead.fullName}</h1>
          <p className="flex items-center gap-xs text-xs text-neutral-600">
            <span
              aria-hidden
              className={cn('h-2 w-2 rounded-full', openDeals.length ? 'bg-success-500' : 'bg-neutral-400')}
            />
            {openDeals.length
              ? `${openDeals.length} negócio${openDeals.length > 1 ? 's' : ''} em andamento`
              : 'Sem negócio em andamento'}
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-xs sm:w-auto">
          <Button
            type="button"
            variant="outline"
            aria-expanded={reminderOpen}
            onClick={() => setReminderOpen((o) => !o)}
          >
            <Bell className="mr-xs h-4 w-4" aria-hidden />
            Adicionar lembrete
          </Button>
          <Button type="button" variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-xs h-4 w-4" aria-hidden />
            Editar lead
          </Button>
          {isManager && (
            <Button type="button" variant="destructive" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="mr-xs h-4 w-4" aria-hidden />
              Excluir lead
            </Button>
          )}
        </div>
      </header>

      {reminderOpen && (
        <div className="mb-md max-w-xl">
          <QuickReminderForm
            leadId={lead.id}
            dealId={singleOpen}
            onClose={() => setReminderOpen(false)}
            onCreated={reload}
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-md lg:grid-cols-3">
        <aside className="space-y-md">
          <section className={CARD} aria-label="Contato">
            <h2 className="mb-sm text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Contato
            </h2>
            <div className="flex items-center gap-sm">
              <span
                aria-hidden
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-50 font-bold text-primary-700"
              >
                {initials(lead.fullName)}
              </span>
              <div className="min-w-0 text-sm">
                <p className="flex items-center gap-xs font-mono text-neutral-900">
                  <Phone className="h-3.5 w-3.5 text-neutral-400" aria-hidden />
                  {lead.phone ?? 'Sem telefone'}
                </p>
                {lead.email ? (
                  <a
                    href={`mailto:${lead.email}`}
                    className="flex items-center gap-xs break-all text-primary-700 hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {lead.email}
                  </a>
                ) : (
                  <p className="flex items-center gap-xs text-neutral-500">
                    <Mail className="h-3.5 w-3.5" aria-hidden />
                    Sem e-mail
                  </p>
                )}
              </div>
            </div>
            {lead.phone && (
              <div className="mt-sm grid grid-cols-2 gap-xs">
                <Button asChild variant="outline" className="h-10">
                  <a href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`}>
                    <Phone className="mr-xs h-4 w-4" aria-hidden />
                    Ligar
                  </a>
                </Button>
                {wa && (
                  <Button asChild className="h-10 bg-success-600 text-white hover:bg-success-700">
                    <a href={wa} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="mr-xs h-4 w-4" aria-hidden />
                      WhatsApp
                    </a>
                  </Button>
                )}
              </div>
            )}
            <dl className="mt-md space-y-xs text-sm">
              <div>
                <dt className="text-xs text-neutral-500">Origem</dt>
                <dd>{sourceLabel(lead.source)}</dd>
              </div>
              <div>
                <dt className="text-xs text-neutral-500">Cliente ligada</dt>
                <dd>
                  {lead.client ? (
                    <Link to={`/clientes/${lead.client.id}`} className="font-semibold text-primary underline">
                      {lead.client.fullName}
                    </Link>
                  ) : (
                    'Ainda não é cliente'
                  )}
                </dd>
              </div>
              {lead.notes && (
                <div>
                  <dt className="text-xs text-neutral-500">Observações</dt>
                  <dd className="whitespace-pre-wrap break-words">{lead.notes}</dd>
                </div>
              )}
            </dl>
          </section>

          <section className={CARD} aria-label="Lembretes">
            <div className="mb-sm flex items-center justify-between gap-sm">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                Lembretes
              </h2>
              <Link
                to={`/comercial/lembretes?lead=${lead.id}`}
                className="text-xs font-semibold text-primary-700 hover:underline"
              >
                Ver todos
              </Link>
            </div>
            <DealRemindersList
              items={reminders.items}
              loading={reminders.loading}
              onChanged={reminders.reload}
            />
          </section>
        </aside>

        <div className="space-y-md lg:col-span-2">
          <section aria-label="Negócios">
            <div className="mb-sm flex flex-wrap items-center justify-between gap-sm">
              <h2 className={SECTION_TITLE}>Negócios</h2>
              <Button type="button" className="shrink-0" onClick={() => setDealForm({ open: true })}>
                <Plus className="mr-xs h-4 w-4" aria-hidden />
                Novo negócio
              </Button>
            </div>
            {deals.length === 0 ? (
              <p className="rounded-lg border border-dashed border-neutral-200 bg-white p-md text-sm text-neutral-600">
                Nenhum negócio ainda.
              </p>
            ) : (
              <ul className="space-y-sm">
                {deals.map((d) => (
                  <DealCard
                    key={d.id}
                    deal={d}
                    stages={stages}
                    assignees={assignees}
                    isManager={isManager}
                    canWin={canWin}
                    onEdit={() => setDealForm({ open: true, deal: d })}
                    onChanged={reload}
                  />
                ))}
              </ul>
            )}
          </section>

          <section className={CARD} aria-label="Histórico de interações">
            <div className="mb-sm flex flex-wrap items-center justify-between gap-sm">
              <h2 className={SECTION_TITLE}>Histórico de interações</h2>
              <Button
                type="button"
                variant="outline"
                className="shrink-0"
                onClick={() => setInteractionOpen(true)}
              >
                Registrar interação
              </Button>
            </div>
            <DealRecordTab entries={entries} onLog={logNote} />
          </section>
        </div>
      </div>

      {editOpen && (
        <LeadFormDialog open={editOpen} onOpenChange={setEditOpen} lead={lead} onSaved={reload} />
      )}
      {dealForm.open && (
        <DealFormDialog
          open
          onOpenChange={(o) => !o && setDealForm({ open: false })}
          leadId={lead.id}
          deal={dealForm.deal}
          defaultSource={lead.source}
          onSaved={reload}
        />
      )}
      {interactionOpen && (
        <InteractionFormDialog
          open
          onOpenChange={setInteractionOpen}
          leadId={lead.id}
          deals={deals}
          onSaved={reload}
        />
      )}
      {isManager && (
        <ConfirmByNameDialog
          open={deleteOpen}
          onOpenChange={(o) => {
            setDeleteOpen(o);
            if (!o) setDeleteError(null);
          }}
          title={`Excluir ${lead.fullName}?`}
          description="O lead sai da lista e dos relatórios. Os negócios e o histórico ficam preservados."
          expectedName={lead.fullName}
          confirmLabel="Excluir lead"
          loading={deleting}
          error={deleteError}
          onConfirm={() => void confirmDelete()}
        />
      )}
    </div>
  );
}
