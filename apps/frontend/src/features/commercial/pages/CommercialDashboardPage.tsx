import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@apollo/client';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  BarChart3,
  Bell,
  Clock,
  MoreVertical,
  Timer,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { cn } from '@/lib/utils';
import { CommercialDealsQuery, type CommercialDeal } from '../api/deals.api';
import { CommercialStagesQuery, type CommercialLead, type CommercialStage } from '../api/leads.api';
import { CommercialRemindersQuery, type CommercialReminder } from '../api/reminders.api';
import { useCommercialAccess } from '../commercial-permissions';
import { DealFormDialog } from '../components/DealFormDialog';
import { LeadFormDialog } from '../components/LeadFormDialog';
import { DateRangeInputs, PillGroup } from '../components/pipeline/PeriodChips';
import { PipelineMetrics } from '../components/pipeline/PipelineMetrics';
import { ReminderFormDialog } from '../components/ReminderFormDialog';
import { centsToDecimal, formatMoney } from '../lib/commercial-labels';
import {
  RESULT_PERIOD_OPTIONS,
  followUpStatus,
  formatMinutes,
  nextActions,
  resultCards,
  slaCards,
  stageCounts,
  type ResultPeriod,
} from '../lib/dashboard';
import { dueBucket } from '../lib/reminders';

const CARD = 'rounded-lg border border-neutral-200 bg-white p-md';
const POPUP_KEY = 'sgs.commercial.overduePopupShown';
const money = (cents: number) => formatMoney(centsToDecimal(cents));

function StatCard({
  icon,
  tone,
  label,
  value,
  sub,
  to,
  hint,
}: {
  icon: React.ReactNode;
  tone: string;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  to?: string;
  hint?: string;
}) {
  const body = (
    <>
      <span className={cn('flex h-9 w-9 items-center justify-center rounded-full', tone)}>{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-neutral-600">{label}</p>
        <p className="text-xl font-bold tabular-nums text-neutral-900">
          {value}
          {sub && <span className="ml-xs text-xs font-semibold text-neutral-600">{sub}</span>}
        </p>
        {hint && <p className="text-[11px] text-neutral-500">{hint}</p>}
      </div>
    </>
  );
  const cls = cn(CARD, 'flex items-start gap-sm', to && 'transition-colors hover:border-primary-300');
  return to ? (
    <Link to={to} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

const STATUS_STYLE = {
  overdue: { label: 'Atrasado', cls: 'bg-error-50 text-error-700' },
  urgent: { label: 'Urgente', cls: 'bg-warning-50 text-warning-700' },
  ok: { label: 'No prazo', cls: 'bg-primary-50 text-primary-700' },
} as const;

export function CommercialDashboardPage() {
  const navigate = useNavigate();
  const { isManager, memberId } = useCommercialAccess();
  const fullName = useAuthStore((s) => s.fullName);
  const firstName = (fullName ?? '').trim().split(/\s+/)[0] ?? '';

  const [period, setPeriod] = useState<ResultPeriod>('month');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [owner, setOwner] = useState('');
  const [editing, setEditing] = useState<CommercialReminder | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [newDealLead, setNewDealLead] = useState<CommercialLead | null>(null);

  const dealsQ = useQuery<{ commercialDeals: { items: CommercialDeal[] } }>(CommercialDealsQuery, {
    variables: { filter: { closedSinceDays: 120, limit: 500 } },
    fetchPolicy: 'cache-and-network',
  });
  const stagesQ = useQuery<{ commercialStages: CommercialStage[] }>(CommercialStagesQuery);
  const remindersQ = useQuery<{ commercialReminders: { items: CommercialReminder[] } }>(
    CommercialRemindersQuery,
    {
      variables: { filter: { status: 'pending', limit: 200, offset: 0 } },
      fetchPolicy: 'cache-and-network',
    },
  );

  const deals = useMemo(() => dealsQ.data?.commercialDeals.items ?? [], [dealsQ.data]);
  const stages = useMemo(() => stagesQ.data?.commercialStages ?? [], [stagesQ.data]);
  const reminders = useMemo(
    () => remindersQ.data?.commercialReminders.items ?? [],
    [remindersQ.data],
  );
  const now = new Date();

  const todayCount = reminders.filter((r) => dueBucket(r, now) === 'today').length;
  // Atrasados "meus": criados por mim ou de negócio meu (o que a API já filtra para atendente).
  const myOverdue = reminders.filter(
    (r) => dueBucket(r, now) === 'overdue' && (!isManager || r.createdBy?.id === memberId),
  ).length;

  // Aviso de atrasados: uma vez por sessão (no Atimos aparecia a cada visita).
  useEffect(() => {
    if (!remindersQ.data || myOverdue === 0) return;
    try {
      if (sessionStorage.getItem(POPUP_KEY)) return;
      sessionStorage.setItem(POPUP_KEY, '1');
    } catch {
      /* sem storage: mostra mesmo assim */
    }
    setPopupOpen(true);
  }, [remindersQ.data, myOverdue]);

  const result = useMemo(() => resultCards(deals, period, from, to), [deals, period, from, to]);
  const sla = useMemo(() => slaCards(deals, stages), [deals, stages]);
  const owners = useMemo(
    () =>
      Array.from(
        new Set(reminders.map((r) => r.createdBy?.displayName).filter((n): n is string => !!n)),
      ).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [reminders],
  );
  const actions = nextActions(reminders, owner);
  const byStage = stageCounts(deals, stages);
  const totalDeals = byStage.reduce((a, b) => a + b.count, 0);
  const loading = (dealsQ.loading || remindersQ.loading) && !dealsQ.data;

  const today = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);

  function resolve(r: CommercialReminder) {
    if (r.dealId) navigate(`/comercial/pipeline?negocio=${r.dealId}`);
    else if (r.lead) navigate(`/comercial/leads/${r.lead.id}`);
    else navigate(`/comercial/lembretes?lembrete=${r.id}`);
  }

  return (
    <div className="space-y-md">
      <div className="flex flex-wrap items-start justify-between gap-sm">
        <div>
          <h1 className="font-serif text-headline-lg text-neutral-800">
            Olá{firstName ? `, ${firstName}` : ''}!
          </h1>
          <p className="flex flex-wrap items-center gap-xs text-sm text-neutral-600">
            <span>{today.charAt(0).toUpperCase() + today.slice(1)}</span>
            {todayCount > 0 || myOverdue > 0 ? (
              <>
                {todayCount > 0 && (
                  <span className="rounded-full bg-warning-50 px-sm text-xs font-semibold text-warning-700">
                    {todayCount} hoje
                  </span>
                )}
                {myOverdue > 0 && (
                  <span className="rounded-full bg-error-50 px-sm text-xs font-semibold text-error-700">
                    {myOverdue} atrasada{myOverdue > 1 ? 's' : ''}
                  </span>
                )}
              </>
            ) : (
              remindersQ.data && (
                <span className="rounded-full bg-success-50 px-sm text-xs font-semibold text-success-700">
                  Tarefas em dia
                </span>
              )
            )}
          </p>
        </div>
        <Button type="button" onClick={() => setNewLeadOpen(true)}>
          <UserPlus className="mr-xs h-4 w-4" aria-hidden />
          Novo negócio
        </Button>
      </div>

      {(dealsQ.error || remindersQ.error) && (
        <p role="alert" className="text-sm text-error-700">
          Não foi possível carregar o painel.
        </p>
      )}
      {loading && <Skeleton className="h-40 w-full" />}

      {isManager && deals.length > 0 && <PipelineMetrics deals={deals} />}

      {isManager && !loading && (
        <section aria-label="Resultado com filtro" className="space-y-sm">
          <div className="flex flex-wrap items-center gap-sm">
            <h2 className="font-serif text-lg font-semibold text-neutral-800">Resultado com filtro</h2>
            <PillGroup
              label="Período do resultado"
              options={RESULT_PERIOD_OPTIONS}
              value={period}
              onChange={(v) => v && setPeriod(v)}
            />
            {period === 'custom' && <DateRangeInputs from={from} to={to} onFrom={setFrom} onTo={setTo} />}
          </div>
          <div className="grid grid-cols-1 gap-sm sm:grid-cols-3">
            <StatCard
              icon={<TrendingUp className="h-4 w-4" />}
              tone="bg-success-50 text-success-700"
              label="Contratos fechados"
              value={result.won}
              sub={`(${money(result.wonCents)})`}
              hint={
                result.conversion != null
                  ? `Conversão: ${Math.round(result.conversion * 100)}% dos fechados`
                  : undefined
              }
            />
            <StatCard
              icon={<ArrowDownRight className="h-4 w-4" />}
              tone="bg-error-50 text-error-700"
              label="Perdidos"
              value={result.lost}
              sub={`(${money(result.lostCents)})`}
            />
            <StatCard
              icon={<BarChart3 className="h-4 w-4" />}
              tone="bg-primary-50 text-primary-700"
              label="Negócios ativos"
              value={result.active}
              sub={`(${money(result.activeCents)})`}
              hint="Agora, independente do período"
            />
          </div>
        </section>
      )}

      {isManager && !loading && (
        <section aria-label="Prazo do funil" className="space-y-sm">
          <h2 className="font-serif text-lg font-semibold text-neutral-800">Prazo do funil</h2>
          <div className="grid grid-cols-1 gap-sm sm:grid-cols-3">
            <StatCard
              icon={<Clock className="h-4 w-4" />}
              tone="bg-neutral-100 text-neutral-700"
              label="Negócios com prazo"
              value={sla.withSla}
              hint="Etapas abertas com prazo configurado."
            />
            <StatCard
              icon={<AlertTriangle className="h-4 w-4" />}
              tone="bg-warning-50 text-warning-700"
              label="Prazo estourado"
              value={<span className="text-warning-700">{sla.overdue}</span>}
              hint="Clique para ver só esses negócios no Pipeline."
              to="/comercial/pipeline?prazo=estourado"
            />
            <StatCard
              icon={<Timer className="h-4 w-4" />}
              tone="bg-neutral-100 text-neutral-700"
              label="Tempo médio sem interação"
              value={formatMinutes(sla.avgIdleMinutes)}
              hint="Média entre os negócios com prazo."
            />
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-md lg:grid-cols-3">
        <section id="proximas-acoes" aria-label="Próximas ações" className={cn(CARD, 'lg:col-span-2')}>
          <div className="mb-sm flex flex-wrap items-center justify-between gap-sm">
            <h2 className="flex items-center gap-xs font-serif text-lg font-semibold text-neutral-800">
              <AlertCircle className="h-4 w-4 text-warning-600" aria-hidden />
              Próximas ações
            </h2>
            <Link to="/comercial/lembretes" className="text-sm font-semibold text-primary-700 hover:underline">
              Ver todas
            </Link>
          </div>
          {isManager && owners.length > 1 && (
            <div className="mb-sm">
              <PillGroup
                label="Responsável"
                toggleable
                allLabel="Todos"
                options={owners.map((n) => ({ code: n, label: n }))}
                value={owner}
                onChange={setOwner}
              />
            </div>
          )}
          {actions.length === 0 ? (
            <p className="py-md text-center text-sm text-neutral-500">Nenhuma ação pendente.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs font-semibold uppercase tracking-wide text-neutral-500">
                  <tr>
                    <th className="py-xs pr-sm">Tarefa / Lead</th>
                    {isManager && <th className="py-xs pr-sm">Responsável</th>}
                    <th className="py-xs pr-sm">Prazo</th>
                    <th className="py-xs pr-sm">Status</th>
                    <th className="py-xs" aria-label="Ações" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {actions.map((r) => {
                    const st = STATUS_STYLE[followUpStatus(r.dueAt, now)];
                    return (
                      <tr key={r.id} data-testid={`action-${r.id}`}>
                        <td className="max-w-[240px] py-xs pr-sm">
                          <p className="truncate font-semibold text-neutral-900">
                            {r.lead?.fullName ?? 'Sem lead'}
                          </p>
                          <p className="truncate text-xs text-neutral-600">{r.title}</p>
                        </td>
                        {isManager && (
                          <td className="py-xs pr-sm text-neutral-700">{r.createdBy?.displayName ?? '—'}</td>
                        )}
                        <td className="whitespace-nowrap py-xs pr-sm tabular-nums text-neutral-700">
                          <Clock className="mr-[2px] inline h-3 w-3 text-neutral-400" aria-hidden />
                          {new Intl.DateTimeFormat('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                            .format(new Date(r.dueAt))
                            .replace(',', '')}
                        </td>
                        <td className="py-xs pr-sm">
                          <span className={cn('rounded-full px-sm py-[1px] text-xs font-semibold', st.cls)}>
                            {st.label}
                          </span>
                        </td>
                        <td className="py-xs text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-9 w-9"
                                aria-label={`Ações de ${r.title}`}
                              >
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => setEditing(r)}>Editar lembrete</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => resolve(r)}>Resolver lembrete</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-label="Status do Pipeline" className={CARD}>
          <h2 className="mb-sm font-serif text-lg font-semibold text-neutral-800">Status do Pipeline</h2>
          {byStage.length === 0 ? (
            <p className="text-sm text-neutral-500">Nenhuma etapa encontrada.</p>
          ) : (
            <ul className="space-y-sm">
              {byStage.map(({ stage, count }) => (
                <li key={stage.id}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="truncate text-neutral-800">{stage.name}</span>
                    <span className="tabular-nums text-neutral-600">
                      {count} lead{count !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="mt-[2px] h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${totalDeals ? (count / totalDeals) * 100 : 0}%`,
                        backgroundColor: stage.color,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Dialog open={popupOpen} onOpenChange={setPopupOpen}>
        <DialogContent className="max-w-sm">
          <DialogTitle className="flex items-center gap-xs font-serif text-lg text-neutral-800">
            <Bell className="h-5 w-5 text-warning-600" aria-hidden />
            Atenção
          </DialogTitle>
          <DialogDescription className="text-sm text-neutral-700">
            Você tem <strong>{myOverdue}</strong> tarefa{myOverdue > 1 ? 's' : ''} de follow-up{' '}
            <strong>atrasada{myOverdue > 1 ? 's' : ''}</strong>.
          </DialogDescription>
          <div className="mt-sm flex justify-end gap-xs">
            <Button type="button" variant="outline" onClick={() => setPopupOpen(false)}>
              Depois
            </Button>
            <Button
              type="button"
              onClick={() => {
                setPopupOpen(false);
                document.getElementById('proximas-acoes')?.scrollIntoView?.({ behavior: 'smooth' });
              }}
            >
              Ver próximas ações
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ReminderFormDialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        reminder={editing}
        onSaved={() => void remindersQ.refetch()}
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
          onSaved={(deal) => navigate(`/comercial/pipeline?negocio=${deal.id}`)}
        />
      )}
    </div>
  );
}
