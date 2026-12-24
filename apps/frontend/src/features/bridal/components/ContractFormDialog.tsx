import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  formatCurrencyDisplay,
  maskCurrency,
  unmaskCurrency,
} from '@/features/catalog/utils/currency-mask';
import { useMediaQuery } from '@/lib/use-media-query';
import { centsToDecimal, decimalToCents } from '@/features/operations/lib/money';
import {
  ContractGroupQuery,
  ContractPackagesQuery,
  ContractServicesQuery,
  ContractSettingsQuery,
  type ContractSettingsData,
  CreateContractMutation,
  UpdateContractMutation,
  ContractsQuery,
  type ContractData,
  type ContractGroupResult,
  type ContractPackagesResult,
  type ContractServicesResult,
  type ContractSettingsResult,
  type CreateContractResult,
  type UpdateContractResult,
} from '../api/contracts.api';
import { BridalGroupQuery } from '../api/bridal.api';
import { contractErrorMessage, formatDateOnly, PAYMENT_MODE_LABEL } from '../lib/contract-labels';
import {
  InstallmentsEditor,
  installmentsValid,
  type InstallmentRow,
  type PaymentModeValue,
} from './InstallmentsEditor';
import { NewContractEventFields } from './NewContractEventFields';
import {
  BRIDE_DRAFT_ID,
  buildNewGroupInput,
  emptyNewContract,
  newContractBrideName,
} from '../lib/new-contract';
import {
  buildContractPreviewInput,
  buildContractSaveInput,
  type ContractFormState,
} from '../lib/contract-preview';
import { buildContractSkeleton } from '../lib/contract-skeleton';
import {
  CONTRACTOR_EDIT_FIELDS,
  contractorDraftErrors,
  contractorDraftFrom,
  contractorFieldFilled,
  contractorPatch,
  maskContractorValue,
  type ContractorDraft,
  type ContractorField,
} from '../lib/contractor-edit';
import { ClientByIdQuery, type ClientByIdResult } from '@/features/clients/api/clients.api';
import { useContractPreview } from '../lib/use-contract-preview';
import { ContractPreviewButton, ContractPreviewPanel } from './ContractPreviewPanel';

const brl = (cents: number) => `R$ ${formatCurrencyDisplay(centsToDecimal(cents))}`;

interface ItemRow {
  key: string;
  groupMemberId: string;
  personName: string;
  isBride: boolean;
  serviceId: string;
  description: string;
  unitPrice: string; // mascarado "80,00"
  quantity: number;
  purpose: string;
  /** Item que veio do pacote (D-05): preservado na edição. */
  packageItem: boolean;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function typedToCents(masked: string): number {
  const un = unmaskCurrency(masked);
  if (!un) return 0;
  try {
    return decimalToCents(un);
  } catch {
    return 0;
  }
}

/** Data limite do restante: evento - N dias (aritmética em UTC, sem fuso). */
function dueDate(eventDate: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(eventDate);
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) - days));
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
}

export interface ContractFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Criação: grupo de origem. */
  groupId?: string;
  /** Edição: contrato existente. */
  contract?: ContractData;
}

export function ContractFormDialog({ open, onOpenChange, groupId, contract }: ContractFormDialogProps) {
  const gid = contract?.groupId ?? groupId;
  const group = useQuery<ContractGroupResult>(ContractGroupQuery, {
    variables: { id: gid },
    skip: !open || !gid,
  });
  const services = useQuery<ContractServicesResult>(ContractServicesQuery, { skip: !open });
  const packages = useQuery<ContractPackagesResult>(ContractPackagesQuery, { skip: !open });
  const settings = useQuery<ContractSettingsResult>(ContractSettingsQuery, { skip: !open });

  // Sem grupo e sem contrato: "Novo contrato" que cria o grupo da noiva junto.
  const isNew = !contract && !gid;
  const ready = (isNew || !!group.data?.bridalGroup) && !!services.data && !!packages.data;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-3xl lg:max-w-[1400px] max-h-[90vh] overflow-y-auto"
        data-testid="contract-form"
      >
        <DialogHeader>
          <DialogTitle>{contract ? `Editar contrato ${contract.code}` : 'Novo contrato'}</DialogTitle>
          <DialogDescription>
            {contract
              ? 'Editar gera nova versão e exige novo aceite da noiva.'
              : isNew
                ? 'Informe a cliente e a data do evento, depois monte os itens, o desconto, a entrada e o prazo do restante.'
                : 'Monte os itens por pessoa, o desconto, a entrada e o prazo do restante.'}
          </DialogDescription>
        </DialogHeader>
        {!ready ? (
          <p className="text-sm text-neutral-600" aria-busy="true">
            {group.error ? 'Não foi possível carregar o grupo.' : 'Carregando…'}
          </p>
        ) : (
          <ContractForm
            group={isNew ? null : group.data!.bridalGroup!}
            services={services.data!.services}
            packages={packages.data!.packages}
            defaultDays={settings.data?.contractSettings.balanceDueDaysBefore}
            settings={settings.data?.contractSettings}
            contract={contract}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ContractForm({
  group: groupProp,
  services,
  packages,
  defaultDays,
  settings,
  contract,
  onClose,
}: {
  /** null = novo contrato sem grupo (o grupo nasce junto, com a noiva/debutante). */
  group: NonNullable<ContractGroupResult['bridalGroup']> | null;
  services: ContractServicesResult['services'];
  packages: ContractPackagesResult['packages'];
  defaultDays?: number;
  /** Textos e dados do studio: viram o modelo mostrado antes da prévia de verdade. */
  settings?: ContractSettingsData;
  contract?: ContractData;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const isNew = !contract && !groupProp;
  const [nc, setNc] = useState(emptyNewContract);
  const brideName = newContractBrideName(nc);
  const brideFallback = nc.eventKind === 'debutante' ? 'Debutante' : 'Noiva';
  // Grupo-rascunho: só a noiva/debutante, coberta pelo contrato.
  const group = useMemo<NonNullable<ContractGroupResult['bridalGroup']>>(
    () =>
      groupProp ?? {
        id: '',
        name: '',
        eventDate: nc.eventDate,
        eventTime: nc.eventTime ?? null,
        status: 'active',
        contractId: null,
        packageId: null,
        members: [
          {
            id: BRIDE_DRAFT_ID,
            clientName: brideName || brideFallback,
            role: 'bride',
            coveredByContract: true,
            services: [],
          },
        ],
      },
    [groupProp, nc.eventDate, nc.eventTime, brideName, brideFallback],
  );
  const personOf = (i: ItemRow) =>
    i.groupMemberId === BRIDE_DRAFT_ID ? brideName || brideFallback : i.personName;
  const priceByService = useMemo(
    () => new Map(services.map((s) => [s.id, s.basePrice])),
    [services],
  );

  const [items, setItems] = useState<ItemRow[]>(() => {
    if (contract) {
      const roleByMember = new Map(group.members.map((m) => [m.id, m.role]));
      return contract.items.map((i) => ({
        key: i.id,
        groupMemberId: i.groupMemberId,
        personName: i.personName,
        isBride: roleByMember.get(i.groupMemberId) === 'bride',
        serviceId: i.serviceId,
        description: i.description,
        unitPrice: formatCurrencyDisplay(i.unitPrice),
        quantity: i.quantity,
        purpose: i.purpose,
        packageItem: i.isPackageItem,
      }));
    }
    return group.members
      .filter((m) => m.coveredByContract)
      .flatMap((m) =>
        m.services.map((s) => ({
          key: `${m.id}:${s.id}`,
          groupMemberId: m.id,
          personName: m.clientName,
          isBride: m.role === 'bride',
          serviceId: s.serviceId,
          description: s.serviceName,
          unitPrice: formatCurrencyDisplay(priceByService.get(s.serviceId) ?? '0.00'),
          quantity: 1,
          purpose: s.purpose === 'trial' ? 'trial' : 'event',
          packageItem: false,
        })),
      );
  });
  // Novo contrato herda o pacote do grupo (se ainda existir no catálogo); edição usa o do contrato.
  const [packageId, setPackageId] = useState<string>(() => {
    if (contract) return contract.packageId ?? '';
    const fromGroup = group.packageId;
    return fromGroup && packages.some((p) => p.id === fromGroup) ? fromGroup : '';
  });
  const [discount, setDiscount] = useState(
    contract && Number(contract.discountAmount) > 0 ? formatCurrencyDisplay(contract.discountAmount) : '',
  );
  const [discountDescription, setDiscountDescription] = useState(contract?.discountDescription ?? '');
  const [paymentMode, setPaymentMode] = useState<PaymentModeValue>(
    (contract?.paymentMode as PaymentModeValue | undefined) ?? 'sinal',
  );
  const [rows, setRows] = useState<InstallmentRow[]>(() =>
    contract && contract.installments.length > 0
      ? contract.installments.map((i) => ({
          dueDate: i.dueDate.slice(0, 10),
          cents: decimalToCents(i.amount),
        }))
      : [{ dueDate: todayIso(), cents: null }],
  );
  // Parcela única acompanha o valor do sinal até a usuária mexer nela.
  const [followDeposit, setFollowDeposit] = useState(!contract);
  const [deposit, setDeposit] = useState(contract ? formatCurrencyDisplay(contract.depositAmount) : '');
  // Enquanto não for manual, o sinal segue o valor de entrada do pacote escolhido.
  // Contrato existente com sinal salvo abre como manual (mantém o depositAmount).
  const [depositManual, setDepositManual] = useState(
    () => !!contract && typedToCents(formatCurrencyDisplay(contract.depositAmount)) > 0,
  );
  const [days, setDays] = useState(contract ? String(contract.balanceDueDaysBefore) : '');
  const [addMember, setAddMember] = useState('');
  const [addService, setAddService] = useState('');
  const [error, setError] = useState('');

  // 261222-edc: editando, a data do evento e a ficha da contratante entram no modal.
  // A ficha vem da cliente (é de lá que o contrato lê) e volta pelo updateContract.
  const [eventDate, setEventDate] = useState(contract ? group.eventDate.slice(0, 10) : '');
  const [eventTime, setEventTime] = useState(contract ? (group.eventTime ?? '') : '');
  const contractorClientId = contract?.contractorClientId ?? contract?.brideClientId ?? '';
  const contractorQuery = useQuery<ClientByIdResult>(ClientByIdQuery, {
    variables: { id: contractorClientId },
    skip: !contract || !contractorClientId,
    fetchPolicy: 'cache-and-network',
  });
  const loadedContractor = contractorQuery.data?.client ?? null;
  const [contractorDraft, setContractorDraft] = useState<ContractorDraft | null>(null);
  const originalContractor = useMemo(
    () => contractorDraftFrom(loadedContractor),
    [loadedContractor],
  );
  // Enquanto ninguém digitou, o formulário mostra a ficha como veio.
  const contractorValues = contractorDraft ?? originalContractor;
  const [contractorTouched, setContractorTouched] = useState<
    Partial<Record<ContractorField, boolean>>
  >({});
  const contractorErrors = useMemo(
    () => contractorDraftErrors(contractorValues),
    [contractorValues],
  );
  const contractorErrorFields = Object.keys(contractorErrors) as ContractorField[];

  // O backend aplica o pacote do contrato no grupo (package_id + serviços da noiva):
  // refaz o grupo para a página dele não ficar com dados velhos no cache.
  const groupRefetch = { query: BridalGroupQuery, variables: { id: group.id } };
  const [createContract, { loading: creating }] = useMutation<CreateContractResult>(
    CreateContractMutation,
    { refetchQueries: [{ query: ContractsQuery }, ...(group.id ? [groupRefetch] : [])] },
  );
  const [updateContract, { loading: updating }] = useMutation<UpdateContractResult>(
    UpdateContractMutation,
    { refetchQueries: [groupRefetch, 'ContractReadiness'] },
  );

  const pkg = packages.find((p) => p.id === packageId) ?? null;
  // Com pacote novo (criação), o backend gera os itens da noiva rateados; só as demais pessoas contam.
  const packageDriven = !!pkg && !contract;
  const covered = group.members.filter((m) => m.coveredByContract);
  const uncovered = group.members.filter((m) => !m.coveredByContract);

  const itemsCents = items
    .filter((i) => !packageDriven || !i.isBride)
    .reduce((acc, i) => acc + typedToCents(i.unitPrice) * i.quantity, 0);
  const itemsSum = itemsCents + (packageDriven ? decimalToCents(pkg!.price) : 0);
  const discountCents = typedToCents(discount);
  const total = Math.max(0, itemsSum - discountCents);

  let suggestedDeposit = 0;
  if (pkg?.depositKind === 'fixed' && pkg.depositValue) suggestedDeposit = decimalToCents(pkg.depositValue);
  if (pkg?.depositKind === 'percent' && pkg.depositValue) {
    suggestedDeposit = Math.round((total * Number(pkg.depositValue)) / 100);
  }
  const aVista = paymentMode === 'a_vista';
  const depositCents = aVista ? total : depositManual ? typedToCents(deposit) : suggestedDeposit;
  const depositDisplay = aVista
    ? formatCurrencyDisplay(centsToDecimal(total))
    : depositManual
      ? deposit
      : suggestedDeposit > 0
        ? formatCurrencyDisplay(centsToDecimal(suggestedDeposit))
        : '';
  const parcelado = paymentMode === 'sinal_parcelado';
  const resolvedRows: InstallmentRow[] =
    !parcelado || followDeposit
      ? [{ dueDate: rows[0]?.dueDate ?? '', cents: depositCents }]
      : rows;
  const installmentsError = installmentsValid(paymentMode, resolvedRows, depositCents, total);

  function resetInstallments() {
    setRows([{ dueDate: todayIso(), cents: null }]);
    setFollowDeposit(true);
  }
  function changeMode(m: PaymentModeValue) {
    setPaymentMode(m);
    resetInstallments();
  }
  const newGroupResult = buildNewGroupInput(nc);
  const daysNum = days !== '' ? Number(days) : (defaultDays ?? 0);

  function updateItem(key: string, patch: Partial<ItemRow>) {
    setItems((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function addItem() {
    const member = covered.find((m) => m.id === addMember);
    const svc = services.find((s) => s.id === addService);
    if (!member || !svc) return;
    setItems((rows) => [
      ...rows,
      {
        key: `new-${Date.now()}-${rows.length}`,
        groupMemberId: member.id,
        personName: member.clientName,
        isBride: member.role === 'bride',
        serviceId: svc.id,
        description: svc.name,
        unitPrice: formatCurrencyDisplay(svc.basePrice),
        quantity: 1,
        purpose: 'event',
        packageItem: false,
      },
    ]);
    setAddService('');
  }

  // Mesmo input para salvar e para a prévia (prévia = o que seria salvo).
  const formState: ContractFormState = {
    contractId: contract?.id ?? null,
    groupId: isNew ? null : group.id,
    newGroup: isNew ? newGroupResult : null,
    items,
    packageId,
    packageDriven,
    discount,
    discountDescription,
    paymentMode,
    depositCents,
    installments: resolvedRows,
    days,
    // só viajam quando mudaram de verdade (ver buildContractSaveInput)
    eventDate: contract && eventDate !== group.eventDate.slice(0, 10) ? eventDate : null,
    eventTime:
      contract && eventTime !== (group.eventTime ?? '') ? eventTime : null,
    contractor: contract ? contractorPatch(contractorValues, originalContractor) : null,
  };
  // A prévia não morre por causa de um campo meio digitado: o campo com erro fica de
  // fora do patch e ela segue com o valor que já está na ficha.
  const previewInput = buildContractPreviewInput(
    contractorErrorFields.length && contract
      ? {
          ...formState,
          contractor: contractorPatch(contractorValues, originalContractor, contractorErrorFields),
        }
      : formState,
  );
  // Telas largas: PDF ao lado, regerado sozinho; celular: botão "Ver prévia".
  const isLg = useMediaQuery('(min-width: 1024px)');
  const preview = useContractPreview(previewInput, { auto: isLg });
  // Enquanto faltam cliente e data, o painel mostra o modelo do contrato em vez de uma
  // frase: quem preenche vê desde o começo o documento que está montando.
  const skeleton = useMemo(
    () => buildContractSkeleton(settings, nc.eventKind),
    [settings, nc.eventKind],
  );

  async function submit() {
    setError('');
    const firstBad = contractorErrorFields[0];
    if (firstBad) {
      setContractorTouched((t) => ({ ...t, [firstBad]: true }));
      setError(contractorErrors[firstBad] ?? 'Corrija os dados da contratante.');
      return;
    }
    const save = buildContractSaveInput(formState);
    if (save.kind === 'incomplete') {
      setError(save.error);
      return;
    }
    try {
      if (save.kind === 'update') {
        const res = await updateContract({ variables: { id: save.id, input: save.input } });
        const payload = res.data?.updateContract;
        if (payload?.errors.length) {
          setError(contractErrorMessage(payload.errors[0]));
          return;
        }
        toast.success('Contrato atualizado. A noiva precisa aceitar a nova versão.');
        onClose();
        return;
      }
      const res = await createContract({ variables: { input: save.input } });
      const payload = res.data?.createContract;
      if (payload?.errors.length) {
        setError(contractErrorMessage(payload.errors[0]));
        return;
      }
      toast.success('Contrato criado.');
      onClose();
      if (payload?.contract) navigate(`/contratos/${payload.contract.id}`);
    } catch {
      setError('Não foi possível salvar o contrato. Tente novamente.');
    }
  }

  const busy = creating || updating;
  const canSubmit =
    !busy &&
    (packageDriven || items.length > 0) &&
    installmentsError === null &&
    contractorErrorFields.length === 0 &&
    (!isNew || newGroupResult.ok);

  const formColumn = (
    <div className="space-y-md lg:max-h-[75vh] lg:overflow-y-auto lg:pr-sm">
      {isNew ? (
        <NewContractEventFields value={nc} onChange={setNc} />
      ) : contract ? (
        <div className="space-y-sm">
          <p className="text-sm text-neutral-700">
            Grupo <span className="font-semibold">{group.name}</span>
          </p>
          <div className="grid grid-cols-2 gap-sm">
            <div>
              <Label htmlFor="contract-event-date" className="text-xs font-semibold text-neutral-700">
                Data do evento
              </Label>
              <Input
                id="contract-event-date"
                type="date"
                value={eventDate}
                className="mt-xs"
                onChange={(e) => setEventDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="contract-event-time" className="text-xs font-semibold text-neutral-700">
                Horário do evento
              </Label>
              <Input
                id="contract-event-time"
                type="time"
                value={eventTime}
                className="mt-xs"
                onChange={(e) => setEventTime(e.target.value)}
              />
            </div>
          </div>
          {eventDate !== group.eventDate.slice(0, 10) && (
            <p className="text-xs text-warning-700" data-testid="reschedule-note">
              O evento sai de {formatDateOnly(group.eventDate)} e o prazo do restante é
              recalculado. Os atendimentos já agendados seguem no dia antigo — refaça a
              agenda pelo grupo.
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-neutral-700">
          Grupo <span className="font-semibold">{group.name}</span> · evento em{' '}
          {formatDateOnly(group.eventDate)}
        </p>
      )}

      {contract && (
        <fieldset className="rounded-md border border-neutral-200 p-sm" data-testid="contractor-fields">
          <legend className="px-xs text-xs font-semibold text-neutral-700">
            Dados da contratante
          </legend>
          <p className="mb-sm text-xs text-neutral-600">
            Entram no contrato e ficam salvos na ficha da cliente.
          </p>
          {!loadedContractor && contractorQuery.loading ? (
            <p className="text-sm text-neutral-600" aria-busy="true">
              Carregando dados da contratante…
            </p>
          ) : (
          <div className="grid grid-cols-2 gap-sm">
            {CONTRACTOR_EDIT_FIELDS.map(({ field, label, wide, inputMode, autoComplete }) => {
              const id = `contractor-${field}`;
              const fieldError = contractorErrors[field];
              // Vermelho quando o valor já está completo (não no primeiro dígito do CPF)
              // ou quando a pessoa saiu do campo.
              const showError =
                !!fieldError &&
                (contractorTouched[field] ||
                  contractorFieldFilled(field, contractorValues[field]));
              return (
                <div key={field} className={wide ? 'col-span-2' : undefined}>
                  <Label htmlFor={id} className="text-xs font-semibold text-neutral-700">
                    {label}
                  </Label>
                  <Input
                    id={id}
                    className="mt-xs"
                    value={contractorValues[field]}
                    inputMode={inputMode}
                    autoComplete={autoComplete ?? 'off'}
                    aria-invalid={showError || undefined}
                    aria-describedby={showError ? `${id}-error` : undefined}
                    onBlur={() => setContractorTouched((t) => ({ ...t, [field]: true }))}
                    onChange={(e) =>
                      setContractorDraft({
                        ...contractorValues,
                        [field]: maskContractorValue(field, e.target.value),
                      })
                    }
                  />
                  {showError && (
                    <p
                      id={`${id}-error`}
                      data-testid={`${id}-error`}
                      className="mt-xs text-xs text-error-600"
                    >
                      {fieldError}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          )}
        </fieldset>
      )}

      <div>
        <Label htmlFor="contract-package" className="text-xs font-semibold text-neutral-700">
          Pacote (opcional)
        </Label>
        <select
          id="contract-package"
          value={packageId}
          onChange={(e) => {
            setPackageId(e.target.value);
            setDepositManual(false);
            setDeposit('');
            resetInstallments();
          }}
          className="mt-xs w-full rounded-md border border-neutral-200 bg-white px-sm py-xs text-sm"
        >
          <option value="">Sem pacote</option>
          {packages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} — R$ {formatCurrencyDisplay(p.price)}
            </option>
          ))}
        </select>
        {packageDriven && (
          <p className="mt-xs text-xs text-neutral-600">
            Os serviços da noiva entram pelo preço do pacote, rateado entre eles.
          </p>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm" data-testid="contract-items">
          <thead>
            <tr className="text-left text-xs text-neutral-500">
              <th className="py-xs">Pessoa</th>
              <th>Serviço</th>
              <th className="w-20">Qtd.</th>
              <th className="w-32">Preço unit.</th>
              <th className="w-24 text-right">Total</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {items.map((i) => {
              const bridePackage = packageDriven && i.isBride;
              return (
                <tr key={i.key} className="border-t border-neutral-100">
                  <td className="py-xs">{personOf(i)}</td>
                  <td>
                    {i.description}
                    {i.packageItem && (
                      <Badge variant="outline" className="ml-xs">
                        Pacote
                      </Badge>
                    )}
                  </td>
                  <td>
                    <Input
                      type="number"
                      min={1}
                      max={99}
                      aria-label={`Quantidade de ${i.description} para ${personOf(i)}`}
                      disabled={bridePackage}
                      value={i.quantity}
                      onChange={(e) =>
                        updateItem(i.key, { quantity: Math.max(1, Number(e.target.value) || 1) })
                      }
                    />
                  </td>
                  <td>
                    <Input
                      inputMode="numeric"
                      aria-label={`Preço de ${i.description} para ${personOf(i)}`}
                      disabled={bridePackage}
                      value={i.unitPrice}
                      onChange={(e) => updateItem(i.key, { unitPrice: maskCurrency(e.target.value) })}
                    />
                  </td>
                  <td className="text-right">
                    {bridePackage ? 'no pacote' : brl(typedToCents(i.unitPrice) * i.quantity)}
                  </td>
                  <td>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={bridePackage}
                      aria-label={`Remover ${i.description} de ${personOf(i)}`}
                      onClick={() => setItems((rows) => rows.filter((r) => r.key !== i.key))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              );
            })}
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="py-sm text-center text-neutral-500">
                  Nenhum item. Adicione serviços abaixo.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {!packageDriven && (
        <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-sm">
          <div>
            <Label htmlFor="contract-add-member" className="text-xs font-semibold text-neutral-700">
              Pessoa
            </Label>
            <select
              id="contract-add-member"
              value={addMember}
              onChange={(e) => setAddMember(e.target.value)}
              className="mt-xs w-full rounded-md border border-neutral-200 bg-white px-sm py-xs text-sm"
            >
              <option value="">Selecione…</option>
              {group.members.map((m) => (
                <option key={m.id} value={m.id} disabled={!m.coveredByContract}>
                  {m.clientName}
                  {m.coveredByContract ? '' : ' — paga avulso'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="contract-add-service" className="text-xs font-semibold text-neutral-700">
              Serviço
            </Label>
            <select
              id="contract-add-service"
              value={addService}
              onChange={(e) => setAddService(e.target.value)}
              className="mt-xs w-full rounded-md border border-neutral-200 bg-white px-sm py-xs text-sm"
            >
              <option value="">Selecione…</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <Button type="button" variant="outline" disabled={!addMember || !addService} onClick={addItem}>
            Adicionar
          </Button>
        </div>
      )}
      {uncovered.length > 0 && (
        <p className="text-xs text-neutral-600" data-testid="contract-uncovered">
          Fora do contrato (paga avulso): {uncovered.map((m) => m.clientName).join(', ')}.
        </p>
      )}

      <div className="grid grid-cols-1 gap-sm sm:grid-cols-3">
        <div>
          <Label htmlFor="contract-discount" className="text-xs font-semibold text-neutral-700">
            Desconto (R$)
          </Label>
          <Input
            id="contract-discount"
            className="mt-xs"
            inputMode="numeric"
            placeholder="0,00"
            value={discount}
            onChange={(e) => setDiscount(maskCurrency(e.target.value))}
          />
          <Label htmlFor="contract-discount-description" className="mt-xs block text-xs font-semibold text-neutral-700">
            Descrição do desconto
          </Label>
          <Input
            id="contract-discount-description"
            className="mt-xs"
            maxLength={120}
            placeholder="ex.: 10% OFF"
            value={discountDescription}
            onChange={(e) => setDiscountDescription(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="contract-deposit" className="text-xs font-semibold text-neutral-700">
            Valor do sinal (R$)
          </Label>
          <Input
            id="contract-deposit"
            className="mt-xs"
            inputMode="numeric"
            placeholder="0,00"
            readOnly={aVista}
            value={depositDisplay}
            onChange={(e) => {
              setDeposit(maskCurrency(e.target.value));
              setDepositManual(true);
            }}
            onBlur={() => {
              if (!aVista && depositManual && !deposit) setDepositManual(false);
            }}
          />
          {!aVista && depositManual && suggestedDeposit > 0 && depositCents !== suggestedDeposit && (
            <button
              type="button"
              data-testid="contract-deposit-reset"
              className="mt-xs text-xs text-primary-600 underline-offset-2 hover:underline"
              onClick={() => {
                setDepositManual(false);
                setDeposit('');
              }}
            >
              Usar valor do pacote (R$ {formatCurrencyDisplay(centsToDecimal(suggestedDeposit))})
            </button>
          )}
        </div>
        <div>
          <Label htmlFor="contract-days" className="text-xs font-semibold text-neutral-700">
            Quitar até (dias antes do evento)
          </Label>
          <Input
            id="contract-days"
            className="mt-xs"
            type="number"
            min={0}
            max={365}
            placeholder={defaultDays != null ? String(defaultDays) : ''}
            value={days}
            onChange={(e) => setDays(e.target.value)}
          />
        </div>
      </div>

      <fieldset className="space-y-xs">
        <legend className="text-xs font-semibold text-neutral-700">Forma de pagamento</legend>
        <RadioGroup
          aria-label="Forma de pagamento"
          value={paymentMode}
          onValueChange={(v) => changeMode(v as PaymentModeValue)}
          className="grid-cols-1 sm:grid-cols-3"
        >
          {(['sinal', 'sinal_parcelado', 'a_vista'] as const).map((m) => (
            <div key={m} className="flex items-center gap-xs">
              <RadioGroupItem value={m} id={`contract-mode-${m}`} />
              <Label htmlFor={`contract-mode-${m}`} className="text-sm">
                {PAYMENT_MODE_LABEL[m]}
              </Label>
            </div>
          ))}
        </RadioGroup>
        <InstallmentsEditor
          mode={paymentMode}
          depositCents={depositCents}
          totalCents={total}
          value={resolvedRows}
          onChange={(r) => {
            setRows(r);
            setFollowDeposit(false);
          }}
        />
      </fieldset>

      <dl className="space-y-xs rounded-md bg-neutral-50 p-sm text-sm" data-testid="contract-summary">
        <div className="flex justify-between">
          <dt>Soma dos itens</dt>
          <dd>{brl(itemsSum)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Desconto</dt>
          <dd>- {brl(discountCents)}</dd>
        </div>
        <div className="flex justify-between font-semibold">
          <dt>Total</dt>
          <dd data-testid="contract-form-total">{brl(total)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>{aVista ? 'À vista' : 'Sinal'}</dt>
          <dd>{brl(depositCents)}</dd>
        </div>
        {!aVista && group.eventDate && (
          <div className="flex justify-between">
            <dt>Restante até {dueDate(group.eventDate, daysNum)}</dt>
            <dd>{brl(Math.max(0, total - depositCents))}</dd>
          </div>
        )}
      </dl>

      {isNew && !newGroupResult.ok && (
        <p className="text-sm text-neutral-600" data-testid="contract-missing">
          Falta preencher: {newGroupResult.error}
        </p>
      )}

      {error && (
        <p role="alert" data-testid="contract-form-error" className="text-sm text-error-600">
          {error}
        </p>
      )}

      {!isLg && previewInput && preview.error && (
        <p data-testid="contract-preview-error" className="text-sm text-error-600">
          Prévia: {preview.error}
        </p>
      )}

      <DialogFooter>
        {!isLg && <ContractPreviewButton preview={preview} hasInput={!!previewInput} />}
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="button" disabled={!canSubmit} data-testid="contract-submit" onClick={() => void submit()}>
          {busy ? 'Salvando…' : contract ? 'Salvar nova versão' : 'Criar contrato'}
        </Button>
      </DialogFooter>
    </div>
  );

  if (!isLg) return formColumn;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-lg">
      {formColumn}
      <div className="h-[75vh]">
        <ContractPreviewPanel
          preview={preview}
          hasInput={!!previewInput}
          skeleton={skeleton}
        />
      </div>
    </div>
  );
}
