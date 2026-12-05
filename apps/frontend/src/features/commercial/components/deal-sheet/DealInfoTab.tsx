import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { ContractPackagesQuery, type ContractPackagesResult } from '@/features/bridal/api/contracts.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useModuleEnabled } from '@/features/access/access-hooks';
import { cn } from '@/lib/utils';
import {
  AssignCommercialDealMutation,
  UpdateCommercialDealMutation,
  type CommercialDeal,
  type CommercialDealPayload,
  type CommercialMember,
  type CommercialStage,
} from '../../api/deals.api';
import {
  KIND_LABEL,
  centsToDecimal,
  firstError,
  formatMoney,
  lostReasonLabel,
  sourceLabel,
  toCents,
} from '../../lib/commercial-labels';
import { discountToCents, formatIdle, sortStages } from '../../lib/pipeline';

const FIELD = 'rounded-lg border border-neutral-200 bg-white px-sm py-xs';
const FIELD_LABEL = 'block text-[10px] font-semibold uppercase tracking-wide text-neutral-500';
const CONTROL =
  'mt-[2px] block w-full min-h-[36px] bg-transparent text-sm text-neutral-900 focus:outline-none';
const SECTION = 'text-xs font-semibold uppercase tracking-wide text-neutral-500';

interface Props {
  deal: CommercialDeal;
  stages: CommercialStage[];
  assignees: CommercialMember[];
  isManager: boolean;
  expanded: boolean;
  /** Troca de etapa; o chamador decide se abre ganho/perda. */
  onStageChange: (stage: CommercialStage) => void;
  onSaved: () => void;
  /** Bloco de lembretes renderizado pelo painel. */
  reminders: React.ReactNode;
}

function initialDiscount(deal: CommercialDeal): string {
  const c = toCents(deal.discountAmount) ?? 0;
  return c === 0 ? '' : centsToDecimal(c).replace('.', ',');
}

export function DealInfoTab({
  deal,
  stages,
  assignees,
  isManager,
  expanded,
  onStageChange,
  onSaved,
  reminders,
}: Props) {
  const isOpen = deal.status === 'open';
  // Fase 13 (decisão provisória 1): sem Pacotes, não há seletor de pacote nem desconto sobre ele.
  const pacotesOn = useModuleEnabled('pacotes');
  const [pendingStage, setPendingStage] = useState<CommercialStage | null>(null);
  const [pendingAssignee, setPendingAssignee] = useState<string | null>(null);
  const [eventDate, setEventDate] = useState(deal.eventDate ?? '');
  const [packageId, setPackageId] = useState(deal.package?.id ?? '');
  const [location, setLocation] = useState(deal.location ?? '');
  const [discountMode, setDiscountMode] = useState<'pct' | 'brl'>('brl');
  const [discount, setDiscount] = useState(initialDiscount(deal));

  const { data: pkgData } = useQuery<ContractPackagesResult>(ContractPackagesQuery, {
    skip: !pacotesOn,
  });
  const packages = useMemo(() => pkgData?.packages ?? [], [pkgData]);
  const [updateDeal, { loading: saving }] = useMutation<{
    updateCommercialDeal: CommercialDealPayload;
  }>(UpdateCommercialDealMutation);
  const [assignDeal, { loading: assigning }] = useMutation<{
    assignCommercialDeal: CommercialDealPayload;
  }>(AssignCommercialDealMutation);

  const priceCents = useMemo(() => {
    if (!packageId) return null;
    const p = packages.find((x) => x.id === packageId);
    if (p) return toCents(String(p.price));
    return packageId === deal.package?.id ? toCents(deal.packagePrice ?? '') : null;
  }, [packageId, packages, deal.package?.id, deal.packagePrice]);
  const discountCents = discountToCents(discountMode, discount, priceCents);
  const finalCents =
    priceCents != null && discountCents != null ? Math.max(0, priceCents - discountCents) : null;

  const diff: Record<string, string | null> = {};
  if ((deal.eventDate ?? '') !== eventDate) diff.eventDate = eventDate || null;
  if (pacotesOn && (deal.package?.id ?? '') !== packageId) diff.packageId = packageId || null;
  if ((deal.location ?? '') !== location.trim()) diff.location = location.trim() || null;
  const curDiscount = toCents(deal.discountAmount) ?? 0;
  if (pacotesOn && discountCents != null && packageId && discountCents !== curDiscount) {
    diff.discountAmount = centsToDecimal(discountCents);
  } else if (!packageId && curDiscount !== 0 && diff.packageId !== undefined) {
    diff.discountAmount = '0.00';
  }
  const dirty = Object.keys(diff).length > 0;

  async function save() {
    if (pacotesOn && discountCents == null && packageId) {
      toast.error('Desconto inválido.');
      return;
    }
    if (!dirty) return;
    try {
      const res = await updateDeal({ variables: { input: { id: deal.id, ...diff } } });
      const p = res.data?.updateCommercialDeal;
      if (!p?.deal) {
        toast.error(firstError(p?.errors, 'Não foi possível salvar.'));
        return;
      }
      toast.success('Alterações salvas.');
      setDiscountMode('brl');
      setDiscount(initialDiscount(p.deal));
      onSaved();
    } catch {
      toast.error('Não foi possível salvar. Tente novamente.');
    }
  }

  async function confirmAssignee() {
    if (pendingAssignee === null) return;
    try {
      const res = await assignDeal({
        variables: { id: deal.id, assigneeMemberId: pendingAssignee || null },
      });
      const p = res.data?.assignCommercialDeal;
      if (p?.errors.length) {
        toast.error(firstError(p.errors, 'Não foi possível trocar o responsável.'));
        return;
      }
      const name = assignees.find((m) => m.id === pendingAssignee)?.displayName;
      toast.success(name ? `Atendimento transferido para ${name}.` : 'Responsável removido.');
      setPendingAssignee(null);
      onSaved();
    } catch {
      toast.error('Não foi possível trocar o responsável.');
    }
  }

  const ordered = sortStages(stages);

  return (
    <div className="space-y-lg">
      <section className="space-y-xs">
        <h3 className={SECTION}>Etapa</h3>
        {isOpen ? (
          <>
            <select
              aria-label="Etapa"
              className="block min-h-[44px] w-full rounded-lg border border-neutral-200 bg-white px-sm text-sm"
              value={pendingStage?.id ?? deal.stage.id}
              onChange={(e) => {
                const s = ordered.find((x) => x.id === e.target.value);
                setPendingStage(s && s.id !== deal.stage.id ? s : null);
              }}
            >
              {ordered.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.kind === 'won' ? ' (ganho)' : s.kind === 'lost' ? ' (perdido)' : ''}
                </option>
              ))}
            </select>
            {pendingStage && (
              <div
                role="alert"
                className="flex flex-wrap items-center gap-xs rounded-lg bg-primary-50 p-sm text-sm"
              >
                <span className="flex-1">
                  Mover para <strong>{pendingStage.name}</strong>?
                </span>
                <Button
                  type="button"
                  className="h-9"
                  onClick={() => {
                    onStageChange(pendingStage);
                    setPendingStage(null);
                  }}
                >
                  Confirmar
                </Button>
                <Button type="button" variant="outline" className="h-9" onClick={() => setPendingStage(null)}>
                  Cancelar
                </Button>
              </div>
            )}
          </>
        ) : (
          <p
            className={cn(
              'rounded-lg border px-sm py-xs text-sm font-semibold',
              deal.status === 'won'
                ? 'border-success-200 bg-success-50 text-success-700'
                : 'border-error-200 bg-error-50 text-error-700',
            )}
          >
            {deal.stage.name}
            {deal.status === 'lost' && deal.lostReasonCode
              ? ` — ${lostReasonLabel(deal.lostReasonCode)}${deal.lostReasonText ? `: ${deal.lostReasonText}` : ''}`
              : ''}
          </p>
        )}
      </section>

      <section className="space-y-sm">
        <h3 className={SECTION}>Dados do negócio</h3>
        <div className={cn('grid grid-cols-1 gap-sm sm:grid-cols-2', expanded && 'lg:grid-cols-3')}>
          <div className={FIELD}>
            <label htmlFor="ds-event" className={FIELD_LABEL}>
              Data do evento
            </label>
            <input
              id="ds-event"
              type="date"
              className={CONTROL}
              value={eventDate}
              disabled={!isOpen}
              onChange={(e) => setEventDate(e.target.value)}
            />
          </div>

          <div className={FIELD}>
            <label htmlFor="ds-assignee" className={FIELD_LABEL}>
              Responsável
            </label>
            {isManager && isOpen ? (
              <div className="flex items-center gap-xs">
                <select
                  id="ds-assignee"
                  className={CONTROL}
                  value={pendingAssignee ?? deal.assignee?.id ?? ''}
                  onChange={(e) =>
                    setPendingAssignee(
                      e.target.value === (deal.assignee?.id ?? '') ? null : e.target.value,
                    )
                  }
                >
                  <option value="">Sem responsável</option>
                  {assignees.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.displayName}
                    </option>
                  ))}
                </select>
                {pendingAssignee !== null && (
                  <>
                    <button
                      type="button"
                      aria-label="Confirmar responsável"
                      disabled={assigning}
                      onClick={() => void confirmAssignee()}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-success-600 text-white"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Descartar troca de responsável"
                      onClick={() => setPendingAssignee(null)}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-error-500 text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            ) : (
              <p id="ds-assignee" className={CONTROL}>
                {deal.assignee?.displayName ?? 'Sem responsável'}
              </p>
            )}
          </div>

          {pacotesOn && (
            <div className={FIELD}>
              <label htmlFor="ds-package" className={FIELD_LABEL}>
                Pacote
              </label>
              <select
                id="ds-package"
                className={CONTROL}
                value={packageId}
                disabled={!isOpen}
                onChange={(e) => {
                  setPackageId(e.target.value);
                  setDiscount('');
                  setDiscountMode('pct');
                }}
              >
                <option value="">Sem pacote</option>
                {deal.package && !packages.some((p) => p.id === deal.package!.id) && (
                  <option value={deal.package.id}>{deal.packageName ?? deal.package.name}</option>
                )}
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatMoney(String(p.price))}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={FIELD}>
            <span className={FIELD_LABEL}>Valor do contrato</span>
            <p data-testid="ds-final" className={cn(CONTROL, 'flex items-center font-bold text-success-700')}>
              {finalCents != null ? formatMoney(centsToDecimal(finalCents)) : formatMoney(deal.finalAmount)}
            </p>
          </div>

          <div className={FIELD}>
            <label htmlFor="ds-location" className={FIELD_LABEL}>
              Local
            </label>
            <input
              id="ds-location"
              className={CONTROL}
              value={location}
              disabled={!isOpen}
              maxLength={200}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <div className={FIELD}>
            <span className={FIELD_LABEL}>Tipo · Origem</span>
            <p className={CONTROL}>
              {KIND_LABEL[deal.kind] ?? deal.kind}
              {deal.beneficiaryName ? ` — ${deal.beneficiaryName}` : ''} · {sourceLabel(deal.source)}
            </p>
          </div>
        </div>

        {isOpen && pacotesOn && (
          <div className="flex flex-wrap items-center gap-xs">
            <span className="text-sm text-neutral-600">Desconto:</span>
            {(['pct', 'brl'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={discountMode === m}
                disabled={!packageId}
                onClick={() => {
                  if (m !== discountMode) {
                    setDiscountMode(m);
                    setDiscount('');
                  }
                }}
                className={cn(
                  'h-9 min-w-[44px] rounded-md border px-sm text-sm disabled:opacity-50',
                  discountMode === m
                    ? 'border-primary bg-primary-50 font-semibold text-primary-700'
                    : 'border-neutral-200 bg-white text-neutral-700',
                )}
              >
                {m === 'pct' ? '%' : 'R$'}
              </button>
            ))}
            <Input
              aria-label={discountMode === 'pct' ? 'Desconto em %' : 'Desconto em reais'}
              className="h-9 w-28"
              inputMode="decimal"
              placeholder={discountMode === 'pct' ? '0' : '0,00'}
              disabled={!packageId}
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
            {!packageId && <span className="text-xs text-neutral-500">Escolha um pacote para dar desconto.</span>}
            {packageId && discountCents == null && (
              <span role="alert" className="text-xs text-error-700">
                {discountMode === 'pct' ? 'Use até 100%, com no máximo 2 casas.' : 'Valor inválido ou acima do preço.'}
              </span>
            )}
          </div>
        )}

        {isOpen && (
          <Button
            type="button"
            size="full"
            disabled={saving || !dirty || (pacotesOn && !!packageId && discountCents == null)}
            onClick={() => void save()}
          >
            <Check className="mr-xs h-4 w-4" aria-hidden />
            {saving ? 'Salvando…' : 'Salvar alterações'}
          </Button>
        )}
      </section>

      <section className="space-y-sm">
        <h3 className={SECTION}>Lembretes</h3>
        {reminders}
      </section>

      <p className="text-xs text-neutral-500">
        Há {formatIdle(deal.stageEnteredAt)} nesta etapa.
      </p>
    </div>
  );
}
