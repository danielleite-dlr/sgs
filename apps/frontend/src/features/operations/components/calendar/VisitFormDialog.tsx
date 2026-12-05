import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { toast } from 'sonner';
import { AlertCircle, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FIELD_LABEL_CLASS, NATIVE_SELECT_CLASS } from '@/lib/field-classes';
import { toDisplayName } from '@/lib/format-name';
import { formatPhoneBr } from '@/lib/format-phone';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DateField } from '@/components/ui/date-field';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
  CreateVisitMutation,
  ProfessionalsForServiceQuery,
  VisitPackagesQuery,
  type CreateVisitResult,
  type ProfessionalsForServiceResult,
  type VisitPackageData,
  type VisitPackagesResult,
} from '../../api/appointments.api';
import {
  ClientsListQuery,
  CreateClientMutation,
  type ClientsListResult,
  type CreateClientResult,
} from '@/features/clients/api/clients.api';
import { maskBrPhone, normalizeBrPhone } from '@/features/identity/member-validation';
import { useHasPermission } from '../../operations-permissions';
import { useItemPermission, useModuleEnabled } from '@/features/access/access-hooks';
import { useBridalPermission } from '@/features/bridal/bridal-permissions';
import { isOverridableTimelineError, requestTimelineOverride } from '../../lib/timeline-override';
import {
  ServicesQuery,
  type ServiceData,
  type ServicesQueryResult,
} from '@/features/catalog/api/servicos.api';
import {
  maskCurrency,
  maskPercentage,
  formatCurrencyDisplay,
  unmaskCurrency,
} from '@/features/catalog/utils/currency-mask';
import { estimateDiscountCents, type DiscountType } from '../../lib/discount';
import { centsToDecimal, decimalToCents } from '../../lib/money';
import { maskTime } from '../../lib/input-masks';
import { PAYMENT_METHODS } from '../../lib/operations-labels';
import {
  buildCreateVisitInput,
  expandPackageAt,
  expandPackageLines,
  lineInterval,
  packageStartTime,
  removePackageLines,
  sequenceTimes,
  suggestVariant,
  type VisitLine,
} from '../../lib/visit-form';
import { filterProfessionalsForService, shouldClearProfessional } from '../../professional-filter';
import { sortFixedFirst } from '../../professional-order';
import {
  SuggestProfessionalsQuery,
  type SuggestProfessionalsResult,
} from '../../api/professional-suggestion.api';
import type { ScheduleProfessional } from './types';

interface LineState {
  id: string;
  /** Modo da linha (D-01): serviço avulso ou pacote. */
  kind: 'service' | 'package';
  /** Linha gerada pelo pacote (D-10): serviço travado, sem lixeira. */
  fromPackage: boolean;
  serviceId: string;
  variantId: string;
  professionalId: string;
  /** Escolha da pessoa (clique, coluna clicada ou cópia da linha anterior): a sugestão nunca troca (D-08). */
  professionalTouched: boolean;
  time: string;
  duration: string;
}

export interface VisitFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTime?: { hour: number; minute: number; profId?: string };
  date: Date;
  professionals: ScheduleProfessional[];
  onCreated: (r: { comandaId: string | null; comandaCode: string | null }) => void;
  /** Abre já com a pessoa e os serviços (vindo do grupo da noiva, quick 261124-mkp). */
  prefill?: { clientId: string; clientName: string; serviceIds: string[] } | null;
}

const SELECT_CLASS = `${NATIVE_SELECT_CLASS} mt-xs`;
const LABEL_CLASS = FIELD_LABEL_CLASS;
const OPTIONAL_CLASS = 'normal-case font-normal tracking-normal';
// D-20: até 4 profissionais a escolha vira controle segmentado; acima disso, select.
const SEGMENTED_MAX = 4;

function dateToBr(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/** "dd/mm/aaaa" → "aaaa-mm-dd"; null se a data ainda está incompleta. */
function brToIso(br: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

function seedTime(initial?: { hour: number; minute: number }): string {
  return initial
    ? `${String(initial.hour).padStart(2, '0')}:${String(initial.minute).padStart(2, '0')}`
    : '';
}

let lineSeq = 0;
function nextLineId(): string {
  lineSeq += 1;
  return `line-${lineSeq}`;
}

function emptyLine(time: string, professionalId = ''): LineState {
  return {
    id: nextLineId(),
    kind: 'service',
    fromPackage: false,
    serviceId: '',
    variantId: '',
    professionalId,
    professionalTouched: professionalId !== '',
    time,
    duration: '',
  };
}

interface LineRowProps {
  index: number;
  line: LineState;
  services: ServiceData[];
  professionals: ScheduleProfessional[];
  canRemove: boolean;
  /** Falso vindo do grupo da noiva (prefill): a linha não oferece pacote. */
  allowPackage: boolean;
  packages: VisitPackageData[];
  /** Já há um pacote no agendamento (D-03). */
  packageTaken: boolean;
  packageName: string;
  showPackageRemove: boolean;
  onChoosePackage: (id: string) => void;
  onRemovePackage: () => void;
  dateField?: ReactNode;
  dateBr: string;
  /** Falso vindo do grupo da noiva (prefill): sem pré-seleção. */
  suggestEnabled: boolean;
  onChange: (patch: Partial<LineState>) => void;
  onRemove: () => void;
}

interface ProfessionalSegmentedProps {
  index: number;
  options: ScheduleProfessional[];
  value: string;
  onPick: (professionalId: string) => void;
}

// Controle segmentado de profissional (D-20) com o padrão radiogroup do WAI-ARIA:
// tabIndex móvel e setas com volta (WCAG 2.1 AA).
function ProfessionalSegmented({ index, options, value, onPick }: ProfessionalSegmentedProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const anyChecked = options.some((p) => p.id === value);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0) return;
    e.preventDefault();
    const current = refs.current.findIndex((el) => el === document.activeElement);
    const from = current >= 0 ? current : Math.max(0, options.findIndex((p) => p.id === value));
    const next = (from + step + options.length) % options.length;
    onPick(options[next].id);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Profissional"
      id={`visit-line-${index}-professional`}
      data-testid={`visit-line-${index}-professional`}
      onKeyDown={onKeyDown}
      className="mt-xs grid gap-1 rounded-md border border-neutral-200 bg-neutral-100 p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((p, i) => {
        const sel = p.id === value;
        return (
          <button
            key={p.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={sel}
            tabIndex={sel || (!anyChecked && i === 0) ? 0 : -1}
            title={p.name}
            data-testid={`visit-line-${index}-professional-${p.id}`}
            onClick={() => onPick(p.id)}
            className={cn(
              'min-h-[44px] truncate rounded-md px-sm text-body transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              sel
                ? 'bg-primary font-semibold text-white'
                : 'bg-transparent text-neutral-600 hover:bg-white',
            )}
          >
            {p.name}
          </button>
        );
      })}
    </div>
  );
}

interface KindToggleProps {
  index: number;
  value: 'service' | 'package';
  packageDisabled: boolean;
  packageTitle: string;
  onPick: (kind: 'service' | 'package') => void;
}

// Serviço | Pacote (D-01): radiogroup com setas e alvos de 44 px.
function KindToggle({ index, value, packageDisabled, packageTitle, onPick }: KindToggleProps) {
  const options: { kind: 'service' | 'package'; label: string; disabled: boolean }[] = [
    { kind: 'service', label: 'Serviço', disabled: false },
    { kind: 'package', label: 'Pacote', disabled: packageDisabled },
  ];
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const from = options.findIndex((o) => o.kind === value);
    const next = (from + 1) % options.length;
    if (options[next].disabled) return;
    onPick(options[next].kind);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Serviço ou pacote"
      data-testid={`visit-line-${index}-kind`}
      onKeyDown={onKeyDown}
      className="grid grid-cols-2 gap-1 rounded-md border border-neutral-200 bg-neutral-100 p-1"
    >
      {options.map((o, i) => {
        const sel = o.kind === value;
        return (
          <button
            key={o.kind}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={sel}
            tabIndex={sel ? 0 : -1}
            disabled={o.disabled}
            title={o.disabled ? packageTitle : undefined}
            data-testid={`visit-line-${index}-kind-${o.kind}`}
            onClick={() => onPick(o.kind)}
            className={cn(
              'min-h-[44px] rounded-md px-sm text-body transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
              sel
                ? 'bg-primary font-semibold text-white'
                : 'bg-transparent text-neutral-600 hover:bg-white',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function LineRow({
  index,
  line,
  services,
  professionals,
  canRemove,
  allowPackage,
  packages,
  packageTaken,
  packageName,
  showPackageRemove,
  onChoosePackage,
  onRemovePackage,
  dateField,
  dateBr,
  suggestEnabled,
  onChange,
  onRemove,
}: LineRowProps) {
  const { data: forService } = useQuery<ProfessionalsForServiceResult>(
    ProfessionalsForServiceQuery,
    {
      variables: { serviceId: line.serviceId },
      skip: !line.serviceId,
      fetchPolicy: 'cache-and-network',
    },
  );
  const allowedIds = useMemo<string[] | null>(
    () =>
      line.serviceId && forService ? forService.professionalsForService.map((p) => p.id) : null,
    [line.serviceId, forService],
  );
  const visible = useMemo(
    () => sortFixedFirst(filterProfessionalsForService(professionals, allowedIds), (p) => p.name),
    [professionals, allowedIds],
  );
  const service = services.find((s) => s.id === line.serviceId);

  // Intervalo da linha com debounce de 300 ms para não consultar a cada tecla.
  const rawInterval = lineInterval(dateBr, line.time, Number(line.duration));
  const rawKey = rawInterval ? `${rawInterval.startsAt}|${rawInterval.endsAt}` : '';
  const [debouncedKey, setDebouncedKey] = useState(rawKey);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedKey(rawKey), 300);
    return () => clearTimeout(t);
  }, [rawKey]);
  const interval = useMemo(() => {
    if (!debouncedKey) return null;
    const [startsAt, endsAt] = debouncedKey.split('|');
    return { startsAt, endsAt };
  }, [debouncedKey]);
  const { data: suggestionData } = useQuery<SuggestProfessionalsResult>(SuggestProfessionalsQuery, {
    variables: { serviceId: line.serviceId, ...interval },
    skip: !suggestEnabled || !line.serviceId || !interval,
    fetchPolicy: 'network-only',
  });
  const suggested =
    suggestEnabled && line.serviceId && interval
      ? (suggestionData?.suggestProfessionals.find((s) => s.suggested) ?? null)
      : null;
  const segmented = visible.length > 0 && visible.length <= SEGMENTED_MAX;

  useEffect(() => {
    if (shouldClearProfessional(line.professionalId, allowedIds)) {
      onChange({ professionalId: '' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowedIds, line.professionalId]);

  const hasVariants = (service?.pricingVariants.length ?? 0) > 0;

  function applyVariant(variantId: string, current: ServiceData | undefined) {
    const variant = current?.pricingVariants.find((v) => v.id === variantId);
    const minutes = variant?.durationMinutes ?? current?.defaultDurationMinutes;
    onChange({ variantId, ...(minutes ? { duration: String(minutes) } : {}) });
  }

  // Pré-seleção (D-08): só enquanto a pessoa não escolheu; aplica a variante por senioridade
  // como a escolha manual, mas sem marcar como tocada (acompanha mudanças de horário).
  useEffect(() => {
    if (!suggested || line.professionalTouched) return;
    if (line.professionalId === suggested.professionalId) return;
    const target = visible.find((p) => p.id === suggested.professionalId);
    if (!target) return;
    const tier = target.seniorityTier ?? null;
    const variant = service ? suggestVariant(service.pricingVariants, tier) : null;
    onChange({ professionalId: target.id });
    if (variant && !line.variantId) applyVariant(variant, service);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggested?.professionalId, line.professionalTouched, line.serviceId, visible]);

  const suggestionText = (() => {
    if (!suggested) return '';
    const kind = suggested.isFixed ? 'fixa livre' : 'não fixa livre';
    if (line.professionalId === suggested.professionalId) {
      return line.professionalTouched ? '' : `Sugestão do sistema: ${suggested.displayName} (${kind})`;
    }
    return line.professionalTouched ? `Sugestão: ${suggested.displayName} (${kind})` : '';
  })();

  function chooseProfessional(professionalId: string) {
    const tier = professionals.find((p) => p.id === professionalId)?.seniorityTier ?? null;
    const suggestedVariant = service ? suggestVariant(service.pricingVariants, tier) : null;
    onChange({ professionalId, professionalTouched: true });
    if (suggestedVariant && !line.variantId) applyVariant(suggestedVariant, service);
  }

  const timeField = (
    <div className={dateField ? 'col-span-6 sm:col-span-4' : 'col-span-6'}>
      <Label className={LABEL_CLASS} htmlFor={`visit-line-${index}-time`}>
        Hora
      </Label>
      <Input
        id={`visit-line-${index}-time`}
        data-testid={`visit-line-${index}-time`}
        value={line.time}
        onChange={(e) => onChange({ time: maskTime(e.target.value) })}
        placeholder="HH:mm"
        inputMode="numeric"
        maxLength={5}
        className="mt-xs tabular-nums"
      />
    </div>
  );
  const durationField = (
    <div className={dateField ? 'col-span-6 sm:col-span-3' : 'col-span-6'}>
      <Label className={LABEL_CLASS} htmlFor={`visit-line-${index}-duration`}>
        Duração (min)
      </Label>
      <Input
        id={`visit-line-${index}-duration`}
        data-testid={`visit-line-${index}-duration`}
        value={line.duration}
        onChange={(e) => onChange({ duration: e.target.value.replace(/\D/g, '').slice(0, 4) })}
        inputMode="numeric"
        placeholder="60"
        className="mt-xs tabular-nums"
      />
    </div>
  );

  return (
    <div
      className="rounded-md border border-neutral-200 bg-white p-sm space-y-sm"
      role="group"
      aria-label={`Serviço ${index + 1}`}
    >
      {line.fromPackage ? (
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <span
            data-testid={`visit-line-${index}-package-badge`}
            className="inline-flex items-center rounded-md bg-primary-100 px-2 py-0.5 text-[12px] font-semibold text-primary-800"
          >
            do pacote {packageName}
          </span>
          {showPackageRemove && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-[44px]"
              data-testid="visit-package-remove"
              onClick={onRemovePackage}
            >
              Remover pacote
            </Button>
          )}
        </div>
      ) : (
        allowPackage && (
          <KindToggle
            index={index}
            value={line.kind}
            packageDisabled={packageTaken || packages.length === 0}
            packageTitle={
              packageTaken ? 'Um pacote por agendamento' : 'Nenhum pacote para esta cliente e data'
            }
            onPick={(kind) => onChange({ kind })}
          />
        )
      )}
      {line.kind === 'package' && !line.fromPackage ? (
        <div>
          <Label className={LABEL_CLASS} htmlFor={`visit-line-${index}-package`}>
            Pacote
          </Label>
          <SearchableSelect
            id={`visit-line-${index}-package`}
            testId={`visit-line-${index}-package`}
            value=""
            options={packages.map((p) => ({ value: p.id, label: p.name }))}
            onChange={(id) => id && onChoosePackage(id)}
            searchPlaceholder="Buscar pacote…"
            emptyText="Nenhum pacote encontrado."
            className="mt-xs"
          />
        </div>
      ) : (
      <div className="flex items-end gap-sm">
        <div
          className={cn(
            'grid flex-1 grid-cols-1 gap-sm',
            hasVariants && 'sm:grid-cols-2',
          )}
        >
          <div>
            <Label className={LABEL_CLASS} htmlFor={`visit-line-${index}-service`}>
              Serviço
            </Label>
            <SearchableSelect
              id={`visit-line-${index}-service`}
              testId={`visit-line-${index}-service`}
              value={line.serviceId}
              disabled={line.fromPackage}
              options={services.map((s) => ({ value: s.id, label: s.name }))}
              onChange={(id) => {
                const next = services.find((s) => s.id === id);
                onChange({
                  serviceId: id,
                  variantId: '',
                  ...(next ? { duration: String(next.defaultDurationMinutes) } : {}),
                });
              }}
              searchPlaceholder="Buscar serviço…"
              emptyText="Nenhum serviço encontrado."
              className="mt-xs"
            />
          </div>
          {/* Só aparece quando o serviço tem variante; a opção vazia mostra o preço do serviço. */}
          {hasVariants && service && (
            <div>
              <Label className={LABEL_CLASS} htmlFor={`visit-line-${index}-variant`}>
                Variante de preço
              </Label>
              <select
                id={`visit-line-${index}-variant`}
                data-testid={`visit-line-${index}-variant`}
                value={line.variantId}
                onChange={(e) => applyVariant(e.target.value, service)}
                className={SELECT_CLASS}
              >
                <option value="">
                  Preço do serviço — R$ {formatCurrencyDisplay(service.basePrice)}
                </option>
                {service.pricingVariants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} — R$ {formatCurrencyDisplay(v.price)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        {canRemove && !line.fromPackage && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-11 w-11 shrink-0"
            onClick={onRemove}
            aria-label={`Remover serviço ${index + 1}`}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>
      )}
      <div>
        {segmented ? (
          <>
            <span className={cn(LABEL_CLASS, 'block')} aria-hidden="true">
              Profissional
            </span>
            <ProfessionalSegmented
              index={index}
              options={visible}
              value={line.professionalId}
              onPick={chooseProfessional}
            />
          </>
        ) : (
          <>
            <Label className={LABEL_CLASS} htmlFor={`visit-line-${index}-professional`}>
              Profissional
            </Label>
            <select
              id={`visit-line-${index}-professional`}
              data-testid={`visit-line-${index}-professional`}
              value={line.professionalId}
              onChange={(e) => chooseProfessional(e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="">Selecione…</option>
              {visible.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </>
        )}
        {suggestionText && (
          <p
            data-testid={`visit-line-${index}-suggestion`}
            aria-live="polite"
            className="mt-xs text-caption text-neutral-600"
          >
            {suggestionText}
          </p>
        )}
        {allowedIds !== null && visible.length === 0 && (
          <p className="mt-xs text-[12px] leading-4 text-neutral-500">
            Nenhum profissional atende a categoria deste serviço.
          </p>
        )}
      </div>
      <div
        data-testid={dateField ? 'visit-when' : undefined}
        className="grid grid-cols-12 gap-sm"
      >
        {dateField}
        {timeField}
        {durationField}
      </div>
    </div>
  );
}

interface ServiceChip {
  name: string;
  price: string | null;
}

function serviceChips(lines: LineState[], services: ServiceData[]): ServiceChip[] {
  return lines.flatMap((l) => {
    const s = services.find((x) => x.id === l.serviceId);
    if (!s) return [];
    const variant = s.pricingVariants.find((v) => v.id === l.variantId);
    const price = variant?.price ?? s.basePrice;
    return [{ name: s.name, price: price ? formatCurrencyDisplay(price) : null }];
  });
}

function brlCents(cents: number): string {
  return formatCurrencyDisplay(centsToDecimal(cents));
}

/**
 * Fase 12.1: soma de tabela (centavos) dos serviços, só para a estimativa do desconto. null com
 * pacote (o preço real muda) ou se algum serviço escolhido não tem preço conhecido.
 */
function discountBaseCentsOf(lines: LineState[], services: ServiceData[]): number | null {
  if (lines.some((l) => l.kind === 'package' || l.fromPackage)) return null;
  let total = 0;
  let any = false;
  for (const l of lines) {
    if (!l.serviceId) continue;
    const s = services.find((x) => x.id === l.serviceId);
    const variant = s?.pricingVariants.find((v) => v.id === l.variantId);
    const price = s ? (variant?.price ?? s.basePrice) : null;
    if (!price) return null;
    try {
      total += decimalToCents(price);
    } catch {
      return null;
    }
    any = true;
  }
  return any ? total : null;
}

export function VisitFormDialog({
  open,
  onOpenChange,
  initialTime,
  date,
  professionals,
  onCreated,
  prefill,
}: VisitFormDialogProps) {
  const [clientSearch, setClientSearch] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [newClientOpen, setNewClientOpen] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientError, setNewClientError] = useState('');
  const canCreateClient = useHasPermission('client.write');
  const [dateBr, setDateBr] = useState(() => dateToBr(date));
  const [packageId, setPackageId] = useState('');
  const [packageName, setPackageName] = useState('');
  // Fase 11 G-01: a Assistente tem coluna na grade, mas não é pré-selecionada nem escolhida.
  const serviceProfessionals = useMemo(
    () => professionals.filter((p) => !p.isAssistant),
    [professionals],
  );
  const seedProfId =
    initialTime?.profId && !professionals.find((p) => p.id === initialTime.profId)?.isAssistant
      ? initialTime.profId
      : undefined;
  const [lines, setLines] = useState<LineState[]>(() => [
    emptyLine(seedTime(initialTime), seedProfId),
  ]);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositMethod, setDepositMethod] = useState('pix');
  // D-20: "Sinal" começa recolhido; abre sozinho se já houver valor preenchido.
  const [depositOpen, setDepositOpen] = useState(false);
  // Fase 12.1 (D-01/D-03): desconto no total, só para quem tem "Conceder desconto".
  const canDiscountItem = useItemPermission('conceder-desconto', 'comanda.discount'); // D-03
  // Fase 13 (D-16, D-20): sem Comanda e caixa não há sinal, desconto nem pacote; sem
  // Pacotes, não há pacote; sem Eventos e noivas, nada de noiva. Some sem aviso.
  const comandaOn = useModuleEnabled('comanda');
  const pacotesOn = useModuleEnabled('pacotes');
  const eventosOn = useModuleEnabled('eventos');
  const showPackage = comandaOn && pacotesOn;
  const canDiscount = canDiscountItem && comandaOn;
  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountType, setDiscountType] = useState<DiscountType>('percent');
  const [discountValue, setDiscountValue] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  // UX-03: no celular, avisa que há mais campos até o corpo chegar ao fim.
  const [atBottom, setAtBottom] = useState(false);
  const updateAtBottom = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    setAtBottom(el.scrollTop + el.clientHeight >= el.scrollHeight - 8);
  }, []);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const prefillSequencePending = useRef(false);

  const { data: clientsData } = useQuery<ClientsListResult>(ClientsListQuery, {
    variables: { search: clientSearch || null, limit: 10, offset: 0 },
    skip: !open,
  });
  const { data: servicesData } = useQuery<ServicesQueryResult>(ServicesQuery, { skip: !open });
  // Pacote de noiva só aparece para a noiva/debutante no dia do contrato; o resto é social.
  const dateIso = brToIso(dateBr);
  const { data: packagesData } = useQuery<VisitPackagesResult>(VisitPackagesQuery, {
    variables: { clientId: clientId || null, date: dateIso ?? '' },
    skip: !open || !dateIso || !showPackage,
  });
  const [createVisit, { loading }] = useMutation<CreateVisitResult>(CreateVisitMutation);
  const canOverrideBridalTimeline = useBridalPermission('bridal.scheduleOverride');
  const canOverrideTimeline = eventosOn && canOverrideBridalTimeline;
  const [createClient, { loading: creatingClient }] = useMutation<CreateClientResult>(
    CreateClientMutation,
    { refetchQueries: ['ClientsList'] },
  );
  const services = servicesData?.services ?? [];
  const selectedPackage = packagesData?.packages.find((p) => p.id === packageId) ?? null;

  // Trocou cliente ou data e o pacote deixou de valer: saem as linhas do pacote (D-05).
  useEffect(() => {
    if (packageId && packagesData && !selectedPackage) removePackage();
  }, [packagesData, packageId, selectedPackage]);

  useEffect(() => {
    if (open) {
      setDateBr(dateToBr(date));
      prefillSequencePending.current = false;
      if (prefill && prefill.serviceIds.length > 0) {
        prefillSequencePending.current = true;
        pickClient(prefill.clientId, prefill.clientName, null);
        setLines(
          prefill.serviceIds.map((serviceId) => ({
            ...emptyLine(seedTime(initialTime), seedProfId),
            serviceId,
          })),
        );
      } else {
        setLines([emptyLine(seedTime(initialTime), seedProfId)]);
      }
      setPackageId('');
      setPackageName('');
      setError('');
      setDepositOpen(depositAmount !== '');
      resetDiscount();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTime, prefill]);

  // Serviço pré-preenchido ganha a duração padrão quando o catálogo chega; no prefill do grupo
  // da noiva, as horas entram em sequência uma única vez por abertura (D-11, sem cascata).
  useEffect(() => {
    const list = servicesData?.services ?? [];
    if (!open || list.length === 0) return;
    const sequence = prefillSequencePending.current;
    prefillSequencePending.current = false;
    setLines((prev) => {
      const filled = prev.some((l) => l.serviceId && !l.duration)
        ? prev.map((l) => {
            if (!l.serviceId || l.duration) return l;
            const svc = list.find((x) => x.id === l.serviceId);
            return svc ? { ...l, duration: String(svc.defaultDurationMinutes) } : l;
          })
        : prev;
      if (!sequence) return filled;
      const times = sequenceTimes(
        filled[0]?.time ?? '',
        filled.map((l) => Number(l.duration)),
      );
      if (times.length === 0 || times[0] === '') return filled;
      return filled.map((l, i) => ({ ...l, time: times[i] }));
    });
  }, [open, servicesData]);

  // Remede o aviso de rolagem quando o conteúdo do corpo muda de altura.
  useEffect(() => {
    if (open) updateAtBottom(bodyRef.current);
  }, [
    open,
    lines.length,
    packageId,
    newClientOpen,
    error,
    depositOpen,
    discountOpen,
    updateAtBottom,
  ]);

  const clientRows = clientsData?.clients.rows ?? [];
  const selectedClient = clientId
    ? { id: clientId, fullName: clientName, phone: clientPhone }
    : null;
  const chips = serviceChips(lines, services);
  const depositLabel = PAYMENT_METHODS.find((m) => m.value === depositMethod)?.label ?? '';
  const discountBaseCents = discountBaseCentsOf(lines, services);
  const discountEstimate =
    discountBaseCents == null
      ? 0
      : estimateDiscountCents(
          discountBaseCents,
          discountType,
          discountValue ? unmaskCurrency(discountValue) : '',
        );

  function resetDiscount() {
    setDiscountOpen(false);
    setDiscountType('percent');
    setDiscountValue('');
    setDiscountReason('');
  }

  function pickClient(id: string, fullName: string, phone: string | null) {
    setClientId(id);
    setClientName(fullName);
    setClientPhone(phone ?? '');
    setClientSearch(fullName);
  }

  function openNewClient() {
    setNewClientOpen(true);
    setNewClientName(clientSearch.trim());
    setNewClientPhone('');
    setNewClientError('');
  }

  async function handleCreateClient() {
    setNewClientError('');
    const fullName = newClientName.trim();
    if (fullName.length < 2) {
      setNewClientError('Informe o nome do cliente.');
      return;
    }
    const phone = normalizeBrPhone(newClientPhone);
    if (!phone) {
      setNewClientError('Informe um telefone válido com DDD.');
      return;
    }
    try {
      const result = await createClient({ variables: { input: { fullName, phone } } });
      const payload = result.data?.createClient;
      if (!payload?.client || payload.errors.length > 0) {
        setNewClientError(payload?.errors[0]?.message ?? 'Não foi possível cadastrar o cliente.');
        return;
      }
      pickClient(payload.client.id, payload.client.fullName, payload.client.phone);
      setNewClientOpen(false);
      toast.success('Cliente cadastrado.');
    } catch {
      setNewClientError('Não foi possível cadastrar o cliente.');
    }
  }

  function reset() {
    setClientSearch('');
    setClientId('');
    setClientName('');
    setClientPhone('');
    setNewClientOpen(false);
    setNewClientName('');
    setNewClientPhone('');
    setNewClientError('');
    setPackageId('');
    setPackageName('');
    setDepositAmount('');
    setDepositMethod('pix');
    setDepositOpen(false);
    resetDiscount();
    setNotes('');
    setError('');
  }

  function close() {
    reset();
    onOpenChange(false);
  }

  function patchLine(i: number, patch: Partial<LineState>) {
    setLines((cur) => cur.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  // D-02: o pacote expande no lugar da linha; D-06: a hora vem da própria linha (ou do fim da
  // linha de cima, ou 09:00); D-07: depois de expandir, editar uma hora não mexe nas outras.
  function choosePackageAt(index: number, id: string) {
    const pkg = packagesData?.packages.find((p) => p.id === id);
    if (!pkg) return;
    const start = packageStartTime(
      lines.map((l) => ({ time: l.time, durationMinutes: Number(l.duration) })),
      index,
    );
    const expanded = expandPackageLines(
      {
        services: pkg.services.map((s) => ({
          serviceId: s.serviceId,
          quantity: s.quantity,
          defaultDurationMinutes: s.service.defaultDurationMinutes,
        })),
      },
      start,
      lines[index]?.professionalId ?? '',
    ).map(
      (l: VisitLine): LineState => ({
        id: nextLineId(),
        kind: 'service',
        fromPackage: true,
        serviceId: l.serviceId,
        variantId: '',
        professionalId: l.professionalId,
        professionalTouched: l.professionalId !== '',
        time: l.time,
        duration: String(l.durationMinutes),
      }),
    );
    setLines((cur) => expandPackageAt(cur, index, expanded));
    setPackageId(pkg.id);
    setPackageName(pkg.name);
  }

  // D-04/D-10: tira só as linhas do pacote; os avulsos ficam.
  function removePackage() {
    setLines((cur) => {
      const first = cur.find((l) => l.fromPackage);
      return removePackageLines(cur, () => emptyLine(first?.time ?? '', first?.professionalId));
    });
    setPackageId('');
    setPackageName('');
  }

  async function handleSave() {
    setError('');
    if (lines.some((l) => l.kind === 'package' && !l.fromPackage)) {
      setError('Escolha o pacote ou volte para Serviço.');
      return;
    }
    const built = buildCreateVisitInput({
      clientId,
      date: dateBr,
      lines: lines.map((l) => ({
        serviceId: l.serviceId,
        variantId: l.variantId || null,
        professionalId: l.professionalId,
        time: l.time,
        durationMinutes: Number(l.duration),
      })),
      packageId: showPackage ? packageId || null : null,
      depositAmount: comandaOn ? depositAmount : '',
      depositMethod,
      notes,
      discountType,
      discountValue: canDiscount ? discountValue : '',
      discountReason,
    });
    if (!built.ok) {
      setError(built.error);
      return;
    }
    try {
      const result = await createVisit({ variables: { input: built.input } });
      let payload = result.data?.createVisit;
      const first = payload?.errors[0];
      if (first && canOverrideTimeline && isOverridableTimelineError(first)) {
        const reason = await requestTimelineOverride(first.message);
        if (reason) {
          const retry = await createVisit({
            variables: { input: { ...built.input, timelineOverride: { reason } } },
          });
          payload = retry.data?.createVisit;
        }
      }
      if (!payload || payload.errors.length > 0) {
        setError(payload?.errors[0]?.message ?? 'Não foi possível criar o agendamento.');
        return;
      }
      const comandaCode = payload.appointments.find((a) => a.comandaCode)?.comandaCode ?? null;
      toast.success(
        comandaCode
          ? `Agendamento criado. Comanda ${comandaCode} aberta.`
          : 'Agendamento criado.',
      );
      onCreated({ comandaId: payload.comandaId, comandaCode });
      close();
    } catch {
      setError('Não foi possível criar o agendamento. Tente novamente.');
    }
  }

  const dateField = (
    <div className="col-span-12 sm:col-span-5">
      <Label className={LABEL_CLASS} htmlFor="visit-date">
        Data
      </Label>
      <DateField
        id="visit-date"
        data-testid="visit-date"
        pickerTestId="visit-date-picker"
        value={dateBr}
        onChange={setDateBr}
        className="mt-xs"
      />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent
        data-testid="visit-form"
        className="max-w-[720px] gap-0 max-sm:gap-0 sm:gap-0 p-0 max-sm:p-0 sm:p-0 max-sm:border-0 h-[100dvh] max-h-[100dvh] rounded-none sm:h-auto sm:max-h-[90vh] sm:rounded-md flex flex-col"
      >
        <header className="flex items-start justify-between gap-sm px-md py-md pr-14 border-b border-neutral-200 bg-white">
          <div className="min-w-0">
            <DialogTitle className="font-serif text-headline-md text-neutral-800">
              Cadastrar agendamento
            </DialogTitle>
            <DialogDescription className="text-[12px] leading-4 text-neutral-500">
              Preencha os detalhes do atendimento
            </DialogDescription>
          </div>
        </header>
        <div
          ref={bodyRef}
          data-testid="visit-form-body"
          onScroll={(e) => updateAtBottom(e.currentTarget)}
          className="flex-1 min-h-0 overflow-y-auto px-md py-md space-y-md"
        >
          <div>
            <Label className={LABEL_CLASS} htmlFor="visit-client-search">
              Cliente
            </Label>
            <Input
              id="visit-client-search"
              data-testid="visit-client-search"
              value={clientSearch}
              onChange={(e) => {
                setClientSearch(e.target.value);
                setClientId('');
              }}
              placeholder="Buscar cliente…"
              className="mt-xs"
            />
            {clientSearch && !clientId && !newClientOpen && (
              <div className="mt-xs max-h-48 overflow-y-auto rounded-md border border-neutral-200 bg-white">
                {clientRows.map((client) => (
                  <button
                    key={client.id}
                    type="button"
                    data-testid={`visit-client-option-${client.id}`}
                    onClick={() => pickClient(client.id, client.fullName, client.phone)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-sm px-sm text-left text-body text-neutral-800 hover:bg-neutral-50"
                  >
                    <span className="truncate">{toDisplayName(client.fullName)}</span>
                    {client.phone && (
                      <span className="shrink-0 text-[12px] tabular-nums text-neutral-500">
                        {formatPhoneBr(client.phone)}
                      </span>
                    )}
                  </button>
                ))}
                {clientsData && clientRows.length === 0 && (
                  <p
                    data-testid="visit-client-empty"
                    className="px-sm py-sm text-body text-neutral-500"
                  >
                    Nenhum cliente encontrado.
                  </p>
                )}
                {canCreateClient && (
                  <button
                    type="button"
                    data-testid="visit-client-new"
                    onClick={openNewClient}
                    className="flex min-h-[44px] w-full items-center gap-xs border-t border-neutral-200 px-sm text-left text-body font-semibold text-primary hover:bg-neutral-50"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Cadastrar cliente
                  </button>
                )}
              </div>
            )}
            {!clientSearch && !clientId && !newClientOpen && canCreateClient && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="mt-xs min-h-[44px] px-0"
                data-testid="visit-client-new-empty"
                onClick={openNewClient}
              >
                <Plus className="mr-xs h-4 w-4" aria-hidden="true" />
                Cadastrar novo cliente
              </Button>
            )}
            {newClientOpen && (
              <div
                data-testid="visit-new-client"
                className="mt-xs space-y-sm rounded-md border border-neutral-200 bg-neutral-100 p-sm"
              >
                <p className="text-label text-neutral-800">Novo cliente</p>
                <div className="grid grid-cols-1 gap-sm sm:grid-cols-2">
                  <div>
                    <Label className={LABEL_CLASS} htmlFor="visit-new-client-name">
                      Nome
                    </Label>
                    <Input
                      id="visit-new-client-name"
                      data-testid="visit-new-client-name"
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      placeholder="Nome completo"
                      className="mt-xs"
                      autoFocus
                    />
                  </div>
                  <div>
                    <Label className={LABEL_CLASS} htmlFor="visit-new-client-phone">
                      Telefone (WhatsApp)
                    </Label>
                    <Input
                      id="visit-new-client-phone"
                      data-testid="visit-new-client-phone"
                      type="tel"
                      inputMode="tel"
                      value={newClientPhone}
                      onChange={(e) => setNewClientPhone(maskBrPhone(e.target.value))}
                      placeholder="(11) 98765-4321"
                      className="mt-xs"
                    />
                  </div>
                </div>
                {newClientError && (
                  <p
                    data-testid="visit-new-client-error"
                    role="alert"
                    className="text-[12px] leading-4 font-semibold text-error-600"
                  >
                    {newClientError}
                  </p>
                )}
                <div className="flex justify-end gap-sm">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setNewClientOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    data-testid="visit-new-client-submit"
                    disabled={creatingClient}
                    onClick={handleCreateClient}
                  >
                    {creatingClient ? 'Salvando…' : 'Salvar cliente'}
                  </Button>
                </div>
              </div>
            )}
            {selectedClient && (
              <p
                data-testid="visit-client-selected"
                className="mt-xs flex min-h-[44px] items-center gap-xs rounded-md bg-neutral-100 px-sm"
              >
                <span className="sr-only">Cliente selecionado: </span>
                <span className="truncate font-serif text-[15px] font-semibold text-neutral-800">
                  {toDisplayName(selectedClient.fullName)}
                </span>
                {selectedClient.phone && (
                  <span className="shrink-0 text-[12px] tabular-nums text-neutral-500">
                    {' · '}
                    {formatPhoneBr(selectedClient.phone)}
                  </span>
                )}
              </p>
            )}
          </div>

          <section className="space-y-sm" aria-label="Serviços">
            <div className="flex items-center justify-between gap-sm">
              <span className={LABEL_CLASS}>Serviço</span>
              <span className="text-overline text-primary-500" data-testid="visit-service-count">
                {chips.length} {chips.length === 1 ? 'selecionado' : 'selecionados'}
              </span>
            </div>
            <div data-testid="visit-service-chips" className="flex flex-wrap items-center gap-1.5">
              {chips.map((chip, i) => (
                <span
                  key={i}
                  data-testid={`visit-service-chip-${i}`}
                  className="inline-flex h-[34px] items-center gap-1.5 rounded-md border border-neutral-200 bg-neutral-100 px-3 text-[12px] font-semibold text-neutral-800"
                >
                  {chip.name}
                  {chip.price && (
                    <span className="whitespace-nowrap text-[11px] font-normal tabular-nums text-neutral-500">
                      R$ {chip.price}
                    </span>
                  )}
                </span>
              ))}
              {lines.length < 10 && (
                <button
                  type="button"
                  data-testid="visit-add-line"
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-dashed border-neutral-200 bg-white px-3 text-label text-neutral-800 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() =>
                    setLines((cur) => {
                      const last = cur[cur.length - 1];
                      return [...cur, emptyLine('', last?.professionalId)];
                    })
                  }
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Adicionar serviço
                </button>
              )}
            </div>
            {lines.map((line, i) => (
              <LineRow
                key={line.id}
                index={i}
                line={line}
                services={services}
                professionals={serviceProfessionals}
                canRemove={lines.length > 1}
                allowPackage={!prefill && showPackage}
                packages={packagesData?.packages ?? []}
                packageTaken={packageId !== ''}
                packageName={packageName}
                showPackageRemove={line.fromPackage && lines.findIndex((l) => l.fromPackage) === i}
                onChoosePackage={(id) => choosePackageAt(i, id)}
                onRemovePackage={removePackage}
                dateField={i === 0 ? dateField : undefined}
                dateBr={dateBr}
                suggestEnabled={!prefill}
                onChange={(patch) => patchLine(i, patch)}
                onRemove={() => setLines((cur) => cur.filter((l) => l.id !== line.id))}
              />
            ))}
          </section>

          {error && (
            <p
              role="alert"
              data-testid="visit-error"
              className="flex items-start gap-xs text-[12px] leading-4 font-semibold text-error-600"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}

          {comandaOn && (
            <section className="rounded-md border border-neutral-200 bg-neutral-100">
              <button
                type="button"
                data-testid="visit-deposit-toggle"
                aria-expanded={depositOpen}
                aria-controls="visit-deposit-content"
                onClick={() => setDepositOpen((o) => !o)}
                className="flex min-h-[44px] w-full items-center justify-between gap-sm rounded-md px-sm text-left text-label text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0 truncate">
                  Sinal <span className="font-normal text-neutral-500">(opcional)</span>
                  {depositAmount && (
                    <span className="font-normal text-neutral-500">
                      {': '}
                      <span className="font-semibold tabular-nums text-neutral-800">
                        R$ {depositAmount}
                      </span>{' '}
                      por {depositLabel}
                    </span>
                  )}
                </span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 shrink-0 text-neutral-500 transition-transform',
                    depositOpen && 'rotate-180',
                  )}
                  aria-hidden="true"
                />
              </button>
              {depositOpen && (
                <div
                  id="visit-deposit-content"
                  className="space-y-xs border-t border-neutral-200 px-sm pb-sm pt-sm"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                    <div>
                      <Label className={LABEL_CLASS} htmlFor="visit-deposit-amount">
                        Valor
                      </Label>
                      <div className="relative mt-xs">
                        <span className="absolute left-sm top-1/2 -translate-y-1/2 text-body text-neutral-500">
                          R$
                        </span>
                        <Input
                          id="visit-deposit-amount"
                          data-testid="visit-deposit-amount"
                          value={depositAmount}
                          onChange={(e) => setDepositAmount(maskCurrency(e.target.value))}
                          inputMode="numeric"
                          placeholder="0,00"
                          className="pl-9 tabular-nums"
                        />
                      </div>
                    </div>
                    <div>
                      <Label className={LABEL_CLASS} htmlFor="visit-deposit-method">
                        Forma de pagamento
                      </Label>
                      <select
                        id="visit-deposit-method"
                        data-testid="visit-deposit-method"
                        value={depositMethod}
                        onChange={(e) => setDepositMethod(e.target.value)}
                        className={SELECT_CLASS}
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <p className="text-[12px] leading-4 text-neutral-500">
                    O sinal fica como crédito do cliente e é usado no fechamento da comanda.
                  </p>
                </div>
              )}
            </section>
          )}

          {canDiscount && (
            <section className="rounded-md border border-neutral-200 bg-neutral-100">
              <button
                type="button"
                data-testid="visit-discount-toggle"
                aria-expanded={discountOpen}
                aria-controls="visit-discount-content"
                onClick={() => setDiscountOpen((o) => !o)}
                className="flex min-h-[44px] w-full items-center justify-between gap-sm rounded-md px-sm text-left text-label text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0 truncate">
                  Desconto <span className="font-normal text-neutral-500">(opcional)</span>
                  {discountValue && (
                    <span className="font-normal text-neutral-500">
                      {': '}
                      <span className="font-semibold tabular-nums text-neutral-800">
                        {discountType === 'percent' ? `${discountValue}%` : `R$ ${discountValue}`}
                      </span>
                    </span>
                  )}
                </span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 shrink-0 text-neutral-500 transition-transform',
                    discountOpen && 'rotate-180',
                  )}
                  aria-hidden="true"
                />
              </button>
              {discountOpen && (
                <div
                  id="visit-discount-content"
                  className="space-y-xs border-t border-neutral-200 px-sm pb-sm pt-sm"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                    <div>
                      <Label className={LABEL_CLASS} htmlFor="visit-discount-type">
                        Tipo
                      </Label>
                      <select
                        id="visit-discount-type"
                        data-testid="visit-discount-type"
                        value={discountType}
                        onChange={(e) => {
                          setDiscountType(e.target.value as DiscountType);
                          setDiscountValue('');
                        }}
                        className={SELECT_CLASS}
                      >
                        <option value="percent">%</option>
                        <option value="amount">R$</option>
                      </select>
                    </div>
                    <div>
                      <Label className={LABEL_CLASS} htmlFor="visit-discount-value">
                        Valor
                      </Label>
                      <div className="relative mt-xs">
                        <span
                          className={cn(
                            'absolute top-1/2 -translate-y-1/2 text-body text-neutral-500',
                            discountType === 'percent' ? 'right-sm' : 'left-sm',
                          )}
                        >
                          {discountType === 'percent' ? '%' : 'R$'}
                        </span>
                        <Input
                          id="visit-discount-value"
                          data-testid="visit-discount-value"
                          value={discountValue}
                          onChange={(e) =>
                            setDiscountValue(
                              discountType === 'percent'
                                ? maskPercentage(e.target.value)
                                : maskCurrency(e.target.value),
                            )
                          }
                          inputMode="numeric"
                          placeholder="0,00"
                          className={cn(
                            'tabular-nums',
                            discountType === 'percent' ? 'pr-9' : 'pl-9',
                          )}
                        />
                      </div>
                    </div>
                  </div>
                  <div>
                    <Label className={LABEL_CLASS} htmlFor="visit-discount-reason">
                      Motivo
                    </Label>
                    <Input
                      id="visit-discount-reason"
                      data-testid="visit-discount-reason"
                      value={discountReason}
                      onChange={(e) => setDiscountReason(e.target.value)}
                      maxLength={200}
                      placeholder="Ex.: cliente fiel"
                      className="mt-xs"
                    />
                  </div>
                  {discountEstimate > 0 && discountBaseCents ? (
                    <p
                      data-testid="visit-discount-estimate"
                      className="text-[12px] leading-4 text-neutral-500"
                    >
                      Desconto estimado: R$ {brlCents(discountEstimate)} de R${' '}
                      {brlCents(discountBaseCents)} (valores de tabela)
                    </p>
                  ) : null}
                  <p className="text-[12px] leading-4 text-neutral-500">
                    Vale para os serviços deste agendamento. A comissão continua sobre o valor
                    cheio.
                  </p>
                </div>
              )}
            </section>
          )}

          <div>
            <Label className={LABEL_CLASS} htmlFor="visit-notes">
              Observações <span className={OPTIONAL_CLASS}>(opcional)</span>
            </Label>
            <Textarea
              id="visit-notes"
              data-testid="visit-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, 400))}
              rows={3}
              className="mt-xs resize-none"
              placeholder="Preferências do cliente, alergias, observações…"
            />
          </div>

          <div
            data-testid="visit-scroll-hint"
            aria-hidden="true"
            className={cn(
              'sticky bottom-0 -mx-md -mb-md border-t border-neutral-200 bg-white py-xs text-center text-[12px] leading-4 text-neutral-500 pointer-events-none sm:hidden',
              atBottom && 'hidden',
            )}
          >
            Role para ver mais campos
          </div>
        </div>
        <footer className="flex gap-sm px-md py-sm border-t border-neutral-200 bg-white sm:justify-end">
          <Button variant="outline" className="flex-1 sm:flex-none" onClick={close}>
            Cancelar
          </Button>
          <Button
            data-testid="visit-submit"
            className="flex-1 sm:flex-none"
            disabled={loading}
            onClick={handleSave}
          >
            {loading ? 'Salvando…' : 'Salvar'}
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
