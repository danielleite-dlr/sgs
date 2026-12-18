import { useEffect, useMemo, useState } from 'react';
import { useApolloClient, useMutation } from '@apollo/client';
import { toast } from 'sonner';
import { RotateCcw, Sparkles } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ProfessionalsForServiceQuery,
  type ProfessionalsForServiceResult,
} from '@/features/operations/api/appointments.api';
import {
  ConfirmBridalScheduleMutation,
  SuggestBridalScheduleMutation,
  type AiScheduleSuggestion,
  type ConfirmBridalScheduleResult,
  type SuggestBridalScheduleResult,
} from '../api/ai-schedule.api';
import {
  ResetBridalEventScheduleMutation,
  ScheduleBridalEventMutation,
  type BridalGroupData,
  type BridalGroupPayload,
  type BridalUserError,
} from '../api/bridal.api';
import {
  isOverridableTimelineError,
  requestTimelineOverride,
} from '@/features/operations/lib/timeline-override';
import { useBridalPermission } from '../bridal-permissions';
import { FALLBACK_REASON_LABEL, errorMessage, formatEventDate } from '../lib/bridal-labels';
import {
  depositsToInput,
  findRowConflicts,
  isRowComplete,
  professionalKey,
  rowsToScheduleItems,
  suggestionToRows,
  toZoned,
  type DepositDraft,
  type ScheduleRow,
} from '../lib/schedule-rows';
import { BridalScheduleEditor, type ProfessionalOption } from './BridalScheduleEditor';

interface Props {
  group: BridalGroupData;
  /** Chamado depois de gravar a agenda (refetch do grupo). */
  onScheduled: () => void;
}

type Mode = 'idle' | 'ai' | 'manual';

// 11 D-12/D-16: motivo em português de quem não coube na sugestão.
const UNSCHEDULED_REASON: Record<string, string> = {
  NO_ELIGIBLE_PROFESSIONAL:
    'nenhuma profissional elegível (para a noiva/debutante, marque quem atende em Profissionais)',
  NO_FREE_PROFESSIONAL_BEFORE_LIMIT:
    'sem profissional livre a tempo do make-off/saída das acompanhantes',
};

export function AiSuggestionPanel({ group, onScheduled }: Props) {
  const client = useApolloClient();
  const canSuggest = useBridalPermission('bridal.aiSuggest');
  const canWrite = useBridalPermission('bridal.write');
  const canOverride = useBridalPermission('bridal.scheduleOverride');
  const [mode, setMode] = useState<Mode>('idle');
  const [suggestion, setSuggestion] = useState<AiScheduleSuggestion | null>(null);
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [deposits, setDeposits] = useState<DepositDraft[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [professionals, setProfessionals] = useState<Record<string, ProfessionalOption[]>>({});
  const [resetOpen, setResetOpen] = useState(false);

  const [suggest, { loading: suggesting }] =
    useMutation<SuggestBridalScheduleResult>(SuggestBridalScheduleMutation);
  const [confirm, { loading: confirming }] =
    useMutation<ConfirmBridalScheduleResult>(ConfirmBridalScheduleMutation);
  const [scheduleManual, { loading: scheduling }] = useMutation<{
    scheduleBridalEvent: BridalGroupPayload;
  }>(ScheduleBridalEventMutation);
  const [resetSchedule, { loading: resetting }] = useMutation<{
    resetBridalEventSchedule: BridalGroupPayload;
  }>(ResetBridalEventScheduleMutation);

  // O teste tem card próprio; contá-lo aqui esconderia os botões do agendamento do evento.
  const appointments = (group.appointments ?? []).filter(
    (a) => a.status !== 'cancelled' && a.purpose !== 'trial',
  );
  const hasSchedule = appointments.length > 0;

  const listKeys = useMemo(
    () => Array.from(new Set(rows.map((r) => professionalKey(r.serviceId, r.role)))).sort(),
    [rows],
  );
  const serviceKey = listKeys.join(',');

  useEffect(() => {
    let cancelled = false;
    for (const key of listKeys) {
      if (professionals[key]) continue;
      const bridal = key.endsWith('|bride');
      const serviceId = bridal ? key.slice(0, -'|bride'.length) : key;
      client
        .query<ProfessionalsForServiceResult>({
          query: ProfessionalsForServiceQuery,
          variables: { serviceId, bridal },
        })
        .then((res) => {
          if (cancelled) return;
          // ordem do servidor: fixas primeiro (D-02)
          setProfessionals((prev) => ({
            ...prev,
            [key]: res.data.professionalsForService.map((p) => ({
              id: p.id,
              name: p.displayName,
              isFixed: p.isFixed,
            })),
          }));
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceKey, client]);

  const hasConflict = findRowConflicts(rows).size > 0;
  const allComplete = rows.length > 0 && rows.every(isRowComplete);
  const busy = confirming || scheduling;

  const depositMembers = group.members
    .filter((m) => !m.coveredByContract)
    .map((m) => ({ id: m.id, name: m.clientName }));

  async function runSuggest() {
    setErrors([]);
    try {
      const res = await suggest({ variables: { groupId: group.id } });
      const payload = res.data?.suggestBridalSchedule;
      if (!payload || payload.errors.length > 0 || !payload.suggestion) {
        setErrors((payload?.errors ?? []).map(errorMessage));
        if (!payload?.errors.length) setErrors(['Não foi possível montar a sugestão.']);
        return;
      }
      setSuggestion(payload.suggestion);
      setRows(suggestionToRows(payload.suggestion));
      setMode('ai');
    } catch {
      setErrors(['Não foi possível montar a sugestão. Tente novamente.']);
    }
  }

  function startManual() {
    const date = group.eventDate.slice(0, 10);
    const manual: ScheduleRow[] = [];
    for (const m of group.members) {
      // Só os serviços do dia do evento, como a sugestão IA: o teste (purpose 'trial') tem
      // data própria e, incluído aqui, duplicava make e penteado da noiva.
      for (const s of m.services.filter((x) => x.purpose === 'event')) {
        manual.push({
          key: `${m.id}-${s.serviceId}-${manual.length}`,
          groupMemberId: m.id,
          personLabel: m.clientName,
          role: m.role,
          serviceId: s.serviceId,
          serviceName: s.serviceName,
          professionalId: '',
          durationMinutes: s.durationMinutes,
          date,
          start: '',
          end: '',
        });
      }
    }
    setSuggestion(null);
    setRows(manual);
    setErrors(manual.length === 0 ? [errorMessage({ code: 'NO_PLANNED_SERVICES', message: '' })] : []);
    setMode('manual');
  }

  async function submit() {
    setErrors([]);
    const items = rowsToScheduleItems(rows);
    const deps = depositsToInput(deposits);
    try {
      const send = async (timelineOverride?: { reason: string }): Promise<BridalUserError[]> => {
        const input = {
          groupId: group.id,
          items,
          deposits: deps,
          ...(timelineOverride ? { timelineOverride } : {}),
        };
        if (mode === 'ai') {
          const res = await confirm({ variables: { input } });
          return res.data?.confirmBridalSchedule.errors ?? [];
        }
        const res = await scheduleManual({ variables: { input } });
        return res.data?.scheduleBridalEvent.errors ?? [];
      };
      let errs = await send();
      // Gerente/Administrador podem forçar com motivo quando o servidor recusa por causa do
      // cronograma da noiva (mesmo tratamento do arrastar na agenda, 04.2-09).
      if (errs.length > 0 && canOverride && isOverridableTimelineError(errs[0])) {
        const reason = await requestTimelineOverride(errs[0].message);
        if (reason) errs = await send({ reason });
      }
      if (errs.length > 0) {
        setErrors(errs.map(errorMessage)); // mantém as linhas editadas
        return;
      }
      toast.success('Agenda do evento criada');
      setMode('idle');
      setRows([]);
      onScheduled();
    } catch {
      setErrors(['Não foi possível gravar a agenda. Tente novamente.']);
    }
  }

  /**
   * Refazer (quick 261218-rfz): cancela os agendamentos do evento no servidor; o grupo
   * volta ao estado sem agenda e o painel reabre com a sugestão da IA.
   */
  async function runReset() {
    setErrors([]);
    try {
      const res = await resetSchedule({ variables: { groupId: group.id } });
      const errs = res.data?.resetBridalEventSchedule.errors ?? [];
      if (errs.length > 0) {
        setErrors(errs.map(errorMessage));
        return;
      }
      setResetOpen(false);
      setMode('idle');
      setRows([]);
      toast.success('Agenda do evento desfeita');
      onScheduled();
    } catch {
      setErrors(['Não foi possível desfazer a agenda. Tente novamente.']);
    }
  }

  if (hasSchedule) {
    return (
      <section aria-label="Agenda do evento" className="space-y-sm">
        {canWrite && (
          <div className="flex flex-wrap items-center justify-between gap-sm">
            <p className="text-body text-neutral-500">
              {appointments.length === 1
                ? '1 atendimento na agenda do evento.'
                : `${appointments.length} atendimentos na agenda do evento.`}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setErrors([]);
                setResetOpen(true);
              }}
              disabled={resetting}
              data-testid="ai-reset"
            >
              <RotateCcw className="mr-xs h-4 w-4" aria-hidden="true" />
              {canSuggest ? 'Refazer agenda com IA' : 'Refazer agenda'}
            </Button>
          </div>
        )}
        <div className="overflow-x-auto rounded-md border border-neutral-200">
          <table className="w-full text-sm">
            <thead className="bg-neutral-100 text-left text-overline uppercase text-neutral-500">
              <tr>
                <th className="p-sm">Pessoa</th>
                <th className="p-sm">Serviço</th>
                <th className="p-sm">Profissional</th>
                <th className="p-sm">Horário</th>
                <th className="p-sm">Status</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((a) => (
                <tr key={a.id} className="border-t border-neutral-200" data-testid={`appt-${a.id}`}>
                  <td className="p-sm">{a.clientName}</td>
                  <td className="p-sm">{a.serviceName}</td>
                  <td className="p-sm">{a.professionalName}</td>
                  <td className="p-sm tabular-nums">
                    {formatEventDate(toZoned(a.startsAt).date)} {toZoned(a.startsAt).time}–
                    {toZoned(a.endsAt).time}
                  </td>
                  <td className="p-sm">
                    {a.status}
                    {a.covered && (
                      <Badge variant="outline" className="ml-xs">
                        Coberto pelo contrato
                      </Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div aria-live="polite" role="alert" className="text-sm text-error" data-testid="ai-errors">
          {errors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>

        <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
          <AlertDialogContent data-testid="ai-reset-dialog">
            <AlertDialogHeader>
              <AlertDialogTitle>Refazer a agenda do evento?</AlertDialogTitle>
              <AlertDialogDescription>
                Os {appointments.length} atendimentos do evento são cancelados e o grupo volta
                a pedir uma nova agenda{canSuggest ? ', com a sugestão da IA' : ''}. O teste da
                noiva e o cronograma do dia continuam como estão. Comanda fechada ou com
                pagamento precisa ser resolvida antes.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={resetting}>Voltar</AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault(); // o diálogo só fecha quando o servidor aceita
                  void runReset();
                }}
                disabled={resetting}
                data-testid="ai-reset-confirm"
              >
                {resetting ? 'Refazendo…' : 'Refazer agenda'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
    );
  }

  return (
    <section aria-label="Agenda do evento" className="space-y-sm" aria-busy={suggesting}>
      <p className="text-body text-neutral-500">Nada é gravado na agenda até você confirmar.</p>

      {mode === 'idle' && group.status === 'active' && (
        <div className="flex flex-wrap gap-sm">
          {canSuggest && (
            <Button type="button" onClick={runSuggest} disabled={suggesting} data-testid="ai-suggest">
              <Sparkles className="mr-xs h-4 w-4" aria-hidden="true" />
              Sugerir agenda IA
            </Button>
          )}
          {canWrite && (
            <Button type="button" variant="outline" onClick={startManual} data-testid="ai-manual">
              Montar manualmente
            </Button>
          )}
        </div>
      )}
      {suggesting && (
        <p role="status" className="text-sm text-neutral-700">
          Montando sugestão…
        </p>
      )}

      {mode !== 'idle' && (
        <div className="space-y-sm">
          {mode === 'ai' && suggestion && (
            <div className="flex flex-wrap items-center gap-sm" data-testid="ai-origin">
              {suggestion.source === 'claude' ? (
                <Badge variant="success">
                  Sugestão da IA{suggestion.model ? ` (${suggestion.model})` : ''}
                </Badge>
              ) : (
                <>
                  <Badge variant="warning">Sugestão simples</Badge>
                  {suggestion.fallbackReason && (
                    <span className="text-sm text-neutral-700">
                      {FALLBACK_REASON_LABEL[suggestion.fallbackReason] ?? suggestion.fallbackReason}
                    </span>
                  )}
                </>
              )}
              {suggestion.cached && <span className="text-xs text-neutral-600">(do cache)</span>}
            </div>
          )}
          {mode === 'ai' && suggestion && suggestion.items.some((it) => !it.professionalIsFixed) && (
            <ul className="space-y-xs text-sm" data-testid="ai-not-fixed-list">
              {suggestion.items
                .filter((it) => !it.professionalIsFixed)
                .map((it) => (
                  <li key={it.personRef} className="flex flex-wrap items-center gap-xs">
                    <span>
                      {it.personLabel} — {it.serviceName}: {it.professionalName}
                    </span>
                    <Badge variant="outline" data-testid="ai-item-not-fixed">
                      Não fixa
                    </Badge>
                  </li>
                ))}
            </ul>
          )}
          {mode === 'ai' && suggestion && (
            <p className="text-sm text-neutral-700" data-testid="ai-companion-ready">
              Acompanhantes prontas até {toZoned(suggestion.companionReadyBy).time}
            </p>
          )}
          {mode === 'ai' && suggestion && suggestion.unscheduled.length > 0 && (
            <section
              role="status"
              className="space-y-xs rounded-md border border-warning p-sm text-sm"
              data-testid="ai-unscheduled"
            >
              <h3 className="font-semibold text-warning">Não coube</h3>
              <ul className="list-disc pl-md">
                {suggestion.unscheduled.map((u) => (
                  <li key={`${u.groupMemberId}-${u.serviceId}`}>
                    {u.personLabel} — {u.serviceName}:{' '}
                    {(u.reason && UNSCHEDULED_REASON[u.reason]) ?? 'não coube no horário'}
                  </li>
                ))}
              </ul>
              <p className="text-neutral-600">
                Resolva chamando uma profissional não fixa, ajustando horários ou com o ajuste de
                Gerente/Admin. Clientes comuns não são remarcadas.
              </p>
            </section>
          )}
          {mode === 'ai' &&
            suggestion?.warnings.map((w) => (
              <p key={w} className="text-sm text-neutral-700">
                {w}
              </p>
            ))}

          <BridalScheduleEditor
            rows={rows}
            onChange={setRows}
            professionalsByService={professionals}
            depositMembers={depositMembers}
            deposits={deposits}
            onDepositsChange={setDeposits}
          />

          <div className="flex flex-wrap gap-sm">
            <Button
              type="button"
              onClick={submit}
              disabled={busy || hasConflict || !allComplete}
              data-testid="ai-confirm"
            >
              Confirmar agenda
            </Button>
            {mode === 'ai' && canSuggest && (
              <Button
                type="button"
                variant="outline"
                onClick={runSuggest}
                disabled={suggesting}
                data-testid="ai-regenerate"
              >
                Gerar de novo
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setMode('idle');
                setRows([]);
                setErrors([]);
              }}
            >
              Descartar
            </Button>
          </div>
        </div>
      )}

      <div aria-live="polite" role="alert" className="text-sm text-error" data-testid="ai-errors">
        {errors.map((e) => (
          <p key={e}>{e}</p>
        ))}
      </div>
    </section>
  );
}
