import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, ExternalLink, MessageCircle, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmByNameDialog } from '@/components/ui/confirm-by-name-dialog';
import { SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import {
  AssignCommercialDealMutation,
  MoveCommercialDealMutation,
  type CommercialDealPayload,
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
import {
  CommercialRemindersQuery,
  CompleteCommercialReminderMutation,
  type CommercialReminder,
  type CommercialReminderPayload,
} from '../api/reminders.api';
import { useCommercialAccess } from '../commercial-permissions';
import {
  KIND_LABEL,
  firstError,
  formatDateTime,
  formatMoney,
  formatYmd,
  interactionTypeLabel,
  sourceLabel,
  whatsAppChatUrl,
} from '../lib/commercial-labels';
import { DealFormDialog } from './DealFormDialog';
import { InteractionFormDialog } from './InteractionFormDialog';
import { LeadFormDialog } from './LeadFormDialog';
import { ReminderFormDialog } from './ReminderFormDialog';

const SELECT_CLASS =
  'min-h-[44px] rounded-md border border-neutral-200 bg-white px-sm py-xs text-sm';

type Variant = 'page' | 'sheet';

function DealCard({
  deal,
  stages,
  assignees,
  isManager,
  canWin,
  onEdit,
  onChanged,
  onWin,
  onLose,
}: {
  deal: CommercialDeal;
  stages: CommercialStage[];
  assignees: CommercialMember[];
  isManager: boolean;
  canWin: boolean;
  onEdit: () => void;
  onChanged: () => void;
  onWin?: (deal: CommercialDeal) => void;
  onLose?: (deal: CommercialDeal) => void;
}) {
  const [moveDeal] = useMutation<{ moveCommercialDeal: CommercialDealPayload }>(
    MoveCommercialDealMutation,
  );
  const [assignDeal] = useMutation<{ assignCommercialDeal: CommercialDealPayload }>(
    AssignCommercialDealMutation,
  );
  const isOpen = deal.stage.kind === 'open';
  const openStages = stages.filter((s) => s.kind === 'open');
  const q = `/comercial/pipeline?negocio=${deal.id}`;
  const title = KIND_LABEL[deal.kind] ?? deal.kind;

  async function move(stageId: string) {
    const res = await moveDeal({ variables: { id: deal.id, stageId } });
    const p = res.data?.moveCommercialDeal;
    if (p?.errors.length) toast.error(firstError(p.errors, 'Não foi possível mover.'));
    else onChanged();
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
      className="rounded-md border border-neutral-200 border-l-4 bg-white p-md"
      style={{ borderLeftColor: deal.stage.color }}
      data-testid={`deal-${deal.id}`}
    >
      <div className="flex flex-wrap items-center gap-xs">
        <h3 className="font-serif text-base font-semibold text-neutral-800">
          {title}
          {deal.beneficiaryName ? ` — ${deal.beneficiaryName}` : ''}
        </h3>
        <Badge variant="secondary">{deal.stage.name}</Badge>
        {deal.overdue && <Badge variant="destructive">Atrasado</Badge>}
      </div>
      <dl className="mt-sm grid grid-cols-1 gap-x-md gap-y-xs text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-neutral-500">Data do evento</dt>
          <dd>{formatYmd(deal.eventDate)}</dd>
        </div>
        <div>
          <dt className="text-xs text-neutral-500">Pacote</dt>
          <dd>{deal.packageName ?? deal.package?.name ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-neutral-500">Desconto</dt>
          <dd>{formatMoney(deal.discountAmount)}</dd>
        </div>
        <div>
          <dt className="text-xs text-neutral-500">Valor final</dt>
          <dd className="font-semibold">{formatMoney(deal.finalAmount)}</dd>
        </div>
        <div>
          <dt className="text-xs text-neutral-500">Responsável</dt>
          <dd>{deal.assignee?.displayName ?? 'Sem responsável'}</dd>
        </div>
        <div>
          <dt className="text-xs text-neutral-500">Origem</dt>
          <dd>{sourceLabel(deal.source)}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-neutral-500">Local</dt>
          <dd className="break-words">{deal.location ?? '—'}</dd>
        </div>
      </dl>

      {isOpen && (
        <div className="mt-md flex flex-wrap items-center gap-sm">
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
          {isManager && (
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
          <Button type="button" variant="outline" className="shrink-0" onClick={onEdit}>
            Editar
          </Button>
          {canWin &&
            (onWin ? (
              <Button
                type="button"
                variant="outline"
                className="shrink-0"
                onClick={() => onWin(deal)}
              >
                Marcar ganho
              </Button>
            ) : (
              <Button asChild variant="outline" className="shrink-0">
                <Link to={`${q}&acao=ganhar`}>Marcar ganho</Link>
              </Button>
            ))}
          {onLose ? (
            <Button
              type="button"
              variant="outline"
              className="shrink-0"
              onClick={() => onLose(deal)}
            >
              Marcar perdido
            </Button>
          ) : (
            <Button asChild variant="outline" className="shrink-0">
              <Link to={`${q}&acao=perder`}>Marcar perdido</Link>
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function ReminderItem({ reminder, onChanged }: { reminder: CommercialReminder; onChanged: () => void }) {
  const [complete, { loading }] = useMutation<{
    completeCommercialReminder: CommercialReminderPayload;
  }>(CompleteCommercialReminderMutation);
  const done = reminder.completedAt != null;

  async function toggle() {
    try {
      const res = await complete({ variables: { id: reminder.id, completed: !done } });
      const p = res.data?.completeCommercialReminder;
      if (p?.errors.length) toast.error(firstError(p.errors, 'Não foi possível atualizar o lembrete.'));
      else onChanged();
    } catch {
      toast.error('Não foi possível atualizar o lembrete.');
    }
  }

  return (
    <li
      data-testid={`reminder-${reminder.id}`}
      className={cn(
        'flex items-start gap-sm rounded-md border p-md',
        done
          ? 'border-neutral-200 bg-neutral-50'
          : reminder.overdue
            ? 'border-error-500 bg-error-50'
            : 'border-neutral-200 bg-white',
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-11 w-11 shrink-0"
        disabled={loading}
        aria-label={done ? `Reabrir lembrete ${reminder.title}` : `Concluir lembrete ${reminder.title}`}
        onClick={() => void toggle()}
      >
        {done ? (
          <CheckCircle2 className="h-5 w-5 text-success-700" />
        ) : (
          <Circle className="h-5 w-5 text-neutral-500" />
        )}
      </Button>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'break-words text-sm font-semibold',
            done ? 'text-neutral-500 line-through' : 'text-neutral-900',
          )}
        >
          {reminder.title}
        </p>
        <p className="text-xs text-neutral-600">
          {formatDateTime(reminder.dueAt)}
          {done && ' · concluído'}
          {!done && reminder.overdue && ' · atrasado'}
        </p>
        {reminder.description && (
          <p className="mt-xs whitespace-pre-wrap break-words text-sm text-neutral-700">
            {reminder.description}
          </p>
        )}
        {reminder.createdBy && (
          <p className="text-xs text-neutral-500">Criado por {reminder.createdBy.displayName}</p>
        )}
      </div>
    </li>
  );
}

function RemindersTab({ leadId }: { leadId: string }) {
  const [formOpen, setFormOpen] = useState(false);
  const pending = useQuery<{ commercialReminders: { items: CommercialReminder[] } }>(
    CommercialRemindersQuery,
    {
      variables: { filter: { status: 'pending', leadId, limit: 50, offset: 0 } },
      fetchPolicy: 'cache-and-network',
    },
  );
  const done = useQuery<{ commercialReminders: { items: CommercialReminder[] } }>(
    CommercialRemindersQuery,
    {
      variables: { filter: { status: 'done', leadId, limit: 20, offset: 0 } },
      fetchPolicy: 'cache-and-network',
    },
  );
  const reload = () => {
    void pending.refetch();
    void done.refetch();
  };
  const items = [
    ...(pending.data?.commercialReminders.items ?? []),
    ...(done.data?.commercialReminders.items ?? []),
  ];
  const loading = (pending.loading || done.loading) && items.length === 0;

  return (
    <div>
      <div className="mb-sm flex justify-end">
        <Button type="button" className="shrink-0" onClick={() => setFormOpen(true)}>
          Novo lembrete
        </Button>
      </div>
      {loading ? (
        <Skeleton className="h-20 w-full" />
      ) : items.length === 0 ? (
        <p className="text-sm text-neutral-600">Nenhum lembrete para este lead.</p>
      ) : (
        <ul className="space-y-sm">
          {items.map((r) => (
            <ReminderItem key={r.id} reminder={r} onChanged={reload} />
          ))}
        </ul>
      )}
      {formOpen && (
        <ReminderFormDialog
          open
          onOpenChange={setFormOpen}
          defaultLeadId={leadId}
          onSaved={reload}
        />
      )}
    </div>
  );
}

interface Props {
  leadId: string;
  /** `page` = rota /comercial/leads/:id; `sheet` = painel lateral do Pipeline. */
  variant?: Variant;
  /** Quando fornecidos, ganhar/perder abrem os diálogos do chamador em vez de navegar. */
  onWin?: (deal: CommercialDeal) => void;
  onLose?: (deal: CommercialDeal) => void;
  /** Chamado após qualquer alteração (para o chamador recarregar seus dados). */
  onChanged?: () => void;
  /** Chamado após excluir o lead. */
  onDeleted?: () => void;
}

/** Ficha do lead: usada na página dedicada e no painel lateral do Pipeline. */
export function LeadDetailPanel({
  leadId,
  variant = 'page',
  onWin,
  onLose,
  onChanged,
  onDeleted,
}: Props) {
  const { isManager, canWin } = useCommercialAccess();
  const [editOpen, setEditOpen] = useState(false);
  const [dealForm, setDealForm] = useState<{ open: boolean; deal?: CommercialDeal }>({
    open: false,
  });
  // null = fechado; senão o tipo já selecionado no diálogo de interação.
  const [interactionType, setInteractionType] = useState<string | null>(null);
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
  const [deleteLead, { loading: deleting }] = useMutation<{
    deleteCommercialLead: CommercialOkPayload;
  }>(DeleteCommercialLeadMutation);

  const lead = data?.commercialLead ?? null;
  const stages = stagesData?.commercialStages ?? [];
  const assignees = assigneesData?.commercialAssignees ?? [];
  const isSheet = variant === 'sheet';

  if (loading && !data) {
    return (
      <>
        {isSheet && <SheetTitle className="sr-only">Carregando lead</SheetTitle>}
        <Skeleton className="h-40 w-full" />
      </>
    );
  }
  if (!lead) {
    return isSheet ? (
      <div className="p-lg">
        <SheetTitle>Lead não encontrado</SheetTitle>
      </div>
    ) : (
      <div>
        <PageHeader title="Lead não encontrado" />
        <Link to="/comercial/leads" className="text-sm font-semibold text-primary underline">
          Voltar para a lista de leads
        </Link>
      </div>
    );
  }

  const deals = lead.deals ?? [];
  const interactions = lead.interactions ?? [];
  const reload = () => {
    void refetch();
    onChanged?.();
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

  /** Abre a conversa no WhatsApp (se houver telefone) e o registro da interação. */
  function openWhatsApp() {
    const url = whatsAppChatUrl(lead?.phone);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
    else toast.info('Lead sem telefone válido — só registrando a interação.');
    setInteractionType('whatsapp');
  }

  const actions = (
    <>
      <Button type="button" variant="outline" onClick={() => setEditOpen(true)}>
        Editar lead
      </Button>
      {isManager && (
        <Button type="button" variant="destructive" onClick={() => setDeleteOpen(true)}>
          Excluir lead
        </Button>
      )}
    </>
  );

  return (
    <div className={cn(isSheet && 'flex min-h-full flex-col')}>
      {isSheet ? (
        <header className="border-b border-neutral-200 pb-md pr-xl">
          <div className="flex items-center gap-sm">
            <span
              aria-hidden
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 font-semibold text-primary-700"
            >
              {lead.fullName.trim().charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <SheetTitle className="break-words text-lg">{lead.fullName}</SheetTitle>
              <SheetDescription className="text-sm">
                {lead.phone ?? lead.email ?? sourceLabel(lead.source)}
              </SheetDescription>
            </div>
          </div>
          <div className="mt-sm flex flex-wrap items-center gap-sm">
            {actions}
            <Link
              to={`/comercial/leads/${lead.id}`}
              className="inline-flex min-h-[44px] items-center gap-xs text-sm font-semibold text-primary-700 underline"
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
              Abrir página completa
            </Link>
          </div>
        </header>
      ) : (
        <PageHeader
          title={lead.fullName}
          breadcrumbs={[{ label: 'Leads', to: '/comercial/leads' }, { label: lead.fullName }]}
          cta={actions}
        />
      )}

      <Tabs defaultValue="resumo" className={cn(isSheet && 'mt-md flex-1')}>
        <TabsList>
          <TabsTrigger value="resumo">Resumo</TabsTrigger>
          <TabsTrigger value="interacoes">
            Interações{interactions.length > 0 ? ` (${interactions.length})` : ''}
          </TabsTrigger>
          <TabsTrigger value="lembretes">Lembretes</TabsTrigger>
        </TabsList>

        <TabsContent value="resumo" className="mt-md space-y-md">
          <section className="rounded-md border border-neutral-200 bg-white p-md">
            <dl className="grid grid-cols-1 gap-x-md gap-y-xs text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-neutral-500">Telefone</dt>
                <dd>{lead.phone ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-neutral-500">E-mail</dt>
                <dd className="break-all">{lead.email ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-neutral-500">Origem</dt>
                <dd>{sourceLabel(lead.source)}</dd>
              </div>
              <div>
                <dt className="text-xs text-neutral-500">Cliente ligada</dt>
                <dd>
                  {lead.client ? (
                    <Link
                      to={`/clientes/${lead.client.id}`}
                      className="font-semibold text-primary underline"
                    >
                      {lead.client.fullName}
                    </Link>
                  ) : (
                    'Ainda não é cliente'
                  )}
                </dd>
              </div>
              {lead.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-neutral-500">Observações</dt>
                  <dd className="whitespace-pre-wrap break-words">{lead.notes}</dd>
                </div>
              )}
            </dl>
          </section>

          <section>
            <div className="mb-sm flex flex-wrap items-center justify-between gap-sm">
              <h2 className="font-serif text-lg font-semibold text-neutral-800">Negócios</h2>
              <Button type="button" className="shrink-0" onClick={() => setDealForm({ open: true })}>
                Novo negócio
              </Button>
            </div>
            {deals.length === 0 ? (
              <p className="text-sm text-neutral-600">Nenhum negócio ainda.</p>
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
                    onWin={onWin}
                    onLose={onLose}
                  />
                ))}
              </ul>
            )}
          </section>
        </TabsContent>

        <TabsContent value="interacoes" className="mt-md">
          <div className="mb-sm flex justify-end">
            <Button type="button" className="shrink-0" onClick={() => setInteractionType('call')}>
              Registrar interação
            </Button>
          </div>
          {interactions.length === 0 ? (
            <p className="text-sm text-neutral-600">Nenhuma interação registrada.</p>
          ) : (
            <ol className="space-y-sm">
              {interactions.map((i) => (
                <li key={i.id} className="rounded-md border border-neutral-200 bg-white p-md">
                  <div className="flex flex-wrap items-center gap-xs text-sm">
                    <Badge variant="secondary">{interactionTypeLabel(i.type)}</Badge>
                    <span className="text-neutral-600">{formatDateTime(i.occurredAt)}</span>
                    {i.createdBy && (
                      <span className="text-neutral-500">por {i.createdBy.displayName}</span>
                    )}
                  </div>
                  {i.notes && (
                    <p className="mt-xs whitespace-pre-wrap break-words text-sm text-neutral-800">
                      {i.notes}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </TabsContent>

        <TabsContent value="lembretes" className="mt-md">
          <RemindersTab leadId={lead.id} />
        </TabsContent>
      </Tabs>

      {isSheet && (
        <footer
          data-testid="lead-sheet-footer"
          className="sticky bottom-0 -mx-lg -mb-lg mt-lg grid grid-cols-2 gap-sm border-t border-neutral-200 bg-white px-lg py-md"
        >
          <Button type="button" variant="outline" onClick={() => setInteractionType('call')}>
            <Phone className="mr-xs h-4 w-4" aria-hidden />
            Registrar Ligação
          </Button>
          <Button
            type="button"
            className="bg-success-600 text-white hover:bg-success-700"
            onClick={openWhatsApp}
          >
            <MessageCircle className="mr-xs h-4 w-4" aria-hidden />
            Registrar WhatsApp
          </Button>
        </footer>
      )}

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
      {interactionType && (
        <InteractionFormDialog
          open
          onOpenChange={(o) => !o && setInteractionType(null)}
          leadId={lead.id}
          deals={deals}
          defaultType={interactionType}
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
