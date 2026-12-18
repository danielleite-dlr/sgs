import { useState } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery } from '@apollo/client';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { AUDIENCES, AUDIENCE_LABEL, NO_AUDIENCE } from '../audience';
import { toast } from 'sonner';
import { CategoriesQuery } from '../api/categorias.api';
import type { CategoriesQueryResult } from '../api/categorias.api';
import {
  ServicesQuery,
  CreateServiceMutation,
  UpdateServiceMutation,
} from '../api/servicos.api';
import {
  CommissionRulesQuery,
  SoftDeleteCommissionRuleMutation,
  type CommissionRuleData,
  type CommissionRulesQueryResult,
} from '../api/comissoes.api';
import type {
  CreateServiceResult,
  UpdateServiceResult,
} from '../api/servicos.api';
import { PricingVariantsEditor } from './PricingVariantsEditor';
import {
  maskCurrency,
  unmaskCurrency,
  formatCurrencyDisplay,
} from '../utils/currency-mask';
import { CommissionRuleForm } from './CommissionRuleForm';
import { InlineCategoryCreate } from './InlineCategoryCreate';
import { selectAllOnFocus } from '../utils/select-on-focus';

// ---- Zod schema ----

// Accepts BR display ("1.500,00") or US ("1500.00"); validation ensures it can be parsed to a positive number
const priceSchema = z
  .string()
  .min(1, 'Informe o preço.')
  .refine(
    (v) => {
      const n = Number(unmaskCurrency(v));
      return !Number.isNaN(n) && n >= 0;
    },
    { message: 'Preço inválido.' },
  );

const variantSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório.'),
  durationMinutes: z.coerce.number().int().positive('Duração inválida.'),
  seniorityTier: z
    .union([
      z.literal('junior'),
      z.literal('pleno'),
      z.literal('senior'),
      z.null(),
    ])
    .nullable()
    .optional(),
  price: priceSchema,
});

const schema = z.object({
  name: z.string().min(2, 'Digite um nome válido.'),
  categoryId: z.string().min(1, 'Selecione uma categoria.'),
  basePrice: priceSchema,
  defaultDurationMinutes: z.coerce.number().int().positive('Duração inválida.'),
  /** Público: '' quando não definido. */
  audience: z.string(),
  pricingVariants: z.array(variantSchema).default([]),
});

type FormValues = z.infer<typeof schema>;

// ---- Types ----

export interface ServicoFormInitial {
  id: string;
  name: string;
  categoryId: string;
  basePrice: string;
  defaultDurationMinutes: number;
  audience?: string | null;
  pricingVariants: Array<{
    name: string;
    durationMinutes: number;
    seniorityTier?: string | null;
    price: string;
  }>;
}

// ---- Component ----

export function ServicoForm({
  initial,
  onClose,
}: {
  initial?: ServicoFormInitial;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [justCreated, setJustCreated] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const isEdit = Boolean(initial);
  const [commissionDialog, setCommissionDialog] = useState<{
    scope: 'service' | 'member_service';
    rule?: CommissionRuleData;
  } | null>(null);

  // Effective service for commission shortcut (existing OR just-saved)
  const targetService = initial ?? justCreated;
  const showCommissionSection = Boolean(targetService);

  const { data: catData } = useQuery<CategoriesQueryResult>(CategoriesQuery);
  const { data: commissionData } = useQuery<CommissionRulesQueryResult>(
    CommissionRulesQuery,
    {
      skip: !targetService,
    },
  );
  const [softDeleteCommission] = useMutation(SoftDeleteCommissionRuleMutation, {
    refetchQueries: [{ query: CommissionRulesQuery }],
  });
  const commissionRules = commissionData?.commissionRules ?? [];
  const professionalCommissions = commissionRules.filter(
    (rule) =>
      rule.scopeType === 'member_service' &&
      rule.service?.id === targetService?.id,
  );
  // Commission of the service itself — applies to every professional that has
  // no rule of their own. Unique per service (uq_cr_org_service).
  const serviceCommission = commissionRules.find(
    (rule) =>
      rule.scopeType === 'service' && rule.service?.id === targetService?.id,
  );

  const [createSvc, { loading: creating }] = useMutation<CreateServiceResult>(
    CreateServiceMutation,
    { refetchQueries: [{ query: ServicesQuery }] },
  );

  const [updateSvc, { loading: updating }] = useMutation<UpdateServiceResult>(
    UpdateServiceMutation,
    { refetchQueries: [{ query: ServicesQuery }] },
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: initial
      ? {
          name: initial.name,
          categoryId: initial.categoryId,
          basePrice: formatCurrencyDisplay(initial.basePrice),
          defaultDurationMinutes: initial.defaultDurationMinutes,
          audience: initial.audience ?? '',
          pricingVariants: initial.pricingVariants.map((v) => ({
            name: v.name,
            durationMinutes: v.durationMinutes,
            seniorityTier:
              (v.seniorityTier as 'junior' | 'pleno' | 'senior' | null) ?? null,
            price: formatCurrencyDisplay(v.price),
          })),
        }
      : {
          name: '',
          categoryId: '',
          basePrice: '',
          defaultDurationMinutes: 60,
          audience: '',
          pricingVariants: [],
        },
    mode: 'onBlur',
  });

  // Flatten root + children for hierarchical category select display
  const allCategories = (catData?.categories ?? []).flatMap((root) => [
    { id: root.id, name: root.name },
    ...(root.children ?? []).map((c) => ({
      id: c.id,
      name: `${root.name} > ${c.name}`,
    })),
  ]);

  // Without a rule of its own the service falls back to the category rule, then
  // to the organization default — surfaced so the user sees what is applied.
  const selectedCategoryId = form.watch('categoryId');
  const inheritedCommission =
    commissionRules.find(
      (rule) =>
        rule.scopeType === 'category' &&
        rule.category?.id === selectedCategoryId,
    ) ?? commissionRules.find((rule) => rule.scopeType === 'default');

  async function onSubmit(values: FormValues) {
    try {
      const payload = {
        name: values.name,
        categoryId: values.categoryId,
        basePrice: unmaskCurrency(values.basePrice),
        defaultDurationMinutes: values.defaultDurationMinutes,
        audience: values.audience || null,
        pricingVariants: values.pricingVariants.map((v) => ({
          name: v.name,
          durationMinutes: v.durationMinutes,
          seniorityTier: v.seniorityTier ?? null,
          price: unmaskCurrency(v.price),
        })),
      };

      if (isEdit && initial) {
        const res = await updateSvc({
          variables: { input: { id: initial.id, ...payload } },
        });
        const errors = res.data?.updateService.errors ?? [];
        if (errors.length) {
          form.setError((errors[0].field as keyof FormValues) ?? 'name', {
            message: errors[0].message,
          });
          return;
        }
        toast.success(t('catalog.toasts.savedChanges'));
      } else {
        const res = await createSvc({ variables: { input: payload } });
        const errors = res.data?.createService.errors ?? [];
        if (errors.length) {
          form.setError((errors[0].field as keyof FormValues) ?? 'name', {
            message: errors[0].message,
          });
          return;
        }
        const created = res.data?.createService.service;
        toast.success(
          t('catalog.toasts.serviceCreated', { name: values.name }),
        );
        if (created) {
          // Stay on the form so user can configure commission in the same step
          setJustCreated({ id: created.id, name: created.name });
          return;
        }
      }
      onClose();
    } catch {
      toast.error(t('catalog.servico.errors.generic'));
    }
  }

  const isLoading = creating || updating;

  async function removeCommission(rule: CommissionRuleData) {
    try {
      const result = await softDeleteCommission({
        variables: { input: { id: rule.id } },
      });
      const errors = result.data?.softDeleteCommissionRule.errors ?? [];
      if (errors.length) {
        toast.error(errors[0].message);
        return;
      }
      toast.success('Comissão removida.');
    } catch {
      toast.error('Não foi possível remover a comissão. Tente novamente.');
    }
  }

  const commissionKindLabel = (rule: CommissionRuleData) =>
    rule.kind === 'percentage' ? 'Percentual (%)' : 'Valor fixo (R$)';

  const formatCommission = (rule: CommissionRuleData) =>
    rule.kind === 'percentage'
      ? `${Number(rule.value).toLocaleString('pt-BR', {
          maximumFractionDigits: 2,
        })}%`
      : new Intl.NumberFormat('pt-BR', {
          style: 'currency',
          currency: 'BRL',
        }).format(Number(rule.value));

  return (
    <FormProvider {...form}>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {/* Service name */}
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {t('catalog.servico.form.nameLabel')}{' '}
                  <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder={t('catalog.servico.form.namePlaceholder')}
                    autoFocus
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Category */}
          <FormField
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {t('catalog.servico.form.categoryLabel')}{' '}
                  <span className="text-destructive">*</span>
                </FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue
                        placeholder={t(
                          'catalog.servico.form.categoryPlaceholder',
                        )}
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {allCategories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
                <InlineCategoryCreate
                  onCreated={(id) =>
                    form.setValue('categoryId', id, { shouldValidate: true, shouldDirty: true })
                  }
                />
              </FormItem>
            )}
          />

          {/* Base price + duration in 2-col grid */}
          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="basePrice"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('catalog.servico.form.basePriceLabel')}{' '}
                    <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="0,00"
                      inputMode="numeric"
                      aria-label="Preço base em reais"
                      onChange={(e) =>
                        field.onChange(maskCurrency(e.target.value))
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="defaultDurationMinutes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('catalog.servico.form.durationLabel')}{' '}
                    <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      {...field}
                      {...selectAllOnFocus()}
                      placeholder={t(
                        'catalog.servico.form.durationPlaceholder',
                      )}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* Público (quick 261217-pub): alimenta o filtro da lista de serviços */}
          <FormField
            control={form.control}
            name="audience"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Público</FormLabel>
                <Select
                  onValueChange={(v) => field.onChange(v === NO_AUDIENCE ? '' : v)}
                  value={field.value || NO_AUDIENCE}
                >
                  <FormControl>
                    <SelectTrigger data-testid="servico-audience">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value={NO_AUDIENCE}>Não definido</SelectItem>
                    {AUDIENCES.map((a) => (
                      <SelectItem key={a} value={a}>
                        {AUDIENCE_LABEL[a]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Separator before pricing variants section */}
          <Separator />

          {/* Pricing variants dynamic editor */}
          <PricingVariantsEditor name="pricingVariants" />

          {/* Commissions — available after the service has an id. */}
          {showCommissionSection && targetService && (
            <>
              <Separator />
              <div className="space-y-4 rounded-md border border-neutral-200 bg-neutral-50 p-3">
                {/* Commission of the service itself */}
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">
                        Comissão do serviço
                      </p>
                      <p className="text-sm text-neutral-500">
                        Vale para todos os profissionais que não tenham um valor
                        próprio neste serviço.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setCommissionDialog({
                          scope: 'service',
                          rule: serviceCommission,
                        })
                      }
                    >
                      {serviceCommission ? (
                        <>
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </>
                      ) : (
                        <>
                          <Plus className="mr-2 h-4 w-4" />
                          Definir
                        </>
                      )}
                    </Button>
                  </div>
                  {serviceCommission ? (
                    <div className="flex items-center justify-between gap-3 rounded border bg-white px-3 py-2">
                      <dl className="flex gap-8">
                        <div>
                          <dt className="text-xs text-neutral-500">Tipo</dt>
                          <dd className="text-sm font-medium">
                            {commissionKindLabel(serviceCommission)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-neutral-500">Valor</dt>
                          <dd className="text-sm font-semibold">
                            {formatCommission(serviceCommission)}
                          </dd>
                        </div>
                      </dl>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Remover comissão do serviço"
                        onClick={() => void removeCommission(serviceCommission)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ) : (
                    <p className="text-sm text-neutral-500">
                      {inheritedCommission
                        ? `Sem comissão própria — vale ${
                            inheritedCommission.scopeType === 'category'
                              ? `a regra da categoria ${inheritedCommission.category?.name ?? ''}`
                              : 'a regra padrão da organização'
                          }: ${formatCommission(inheritedCommission)}.`
                        : 'Nenhuma comissão cadastrada para este serviço.'}
                    </p>
                  )}
                </div>

                <Separator />

                {/* Per-professional overrides */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">
                        Comissões por profissional
                      </p>
                      <p className="text-sm text-neutral-500">
                        Sobrepõem a comissão do serviço para o profissional
                        escolhido.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setCommissionDialog({ scope: 'member_service' })
                      }
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Adicionar
                    </Button>
                  </div>
                  {professionalCommissions.length > 0 ? (
                    <ul className="divide-y rounded border bg-white">
                      {professionalCommissions.map((rule) => (
                        <li
                          key={rule.id}
                          className="flex items-center justify-between gap-3 px-3 py-2"
                        >
                          <div>
                            <p className="text-sm font-medium">
                              {rule.member?.displayName ?? 'Profissional'}
                            </p>
                            <p className="text-xs text-neutral-500">
                              {commissionKindLabel(rule)}:{' '}
                              {formatCommission(rule)}
                            </p>
                          </div>
                          <div className="flex gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Editar comissão de ${rule.member?.displayName ?? 'profissional'}`}
                              onClick={() =>
                                setCommissionDialog({
                                  scope: 'member_service',
                                  rule,
                                })
                              }
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Remover comissão de ${rule.member?.displayName ?? 'profissional'}`}
                              onClick={() => void removeCommission(rule)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-neutral-500">
                      Nenhuma comissão específica cadastrada.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          <DialogFooter>
            {justCreated ? (
              <Button type="button" onClick={onClose}>
                Concluir
              </Button>
            ) : (
              <>
                <Button type="button" variant="outline" onClick={onClose}>
                  {t('catalog.categoria.form.cancel')}
                </Button>
                <Button type="submit" disabled={isLoading}>
                  {isLoading
                    ? t('catalog.categoria.form.submitting')
                    : isEdit
                      ? t('catalog.categoria.form.submitEdit')
                      : t('catalog.categoria.form.submitCreate')}
                </Button>
              </>
            )}
          </DialogFooter>
        </form>
      </Form>

      {/* Commission rule shortcut dialog (rendered outside the form) */}
      {showCommissionSection && targetService && commissionDialog && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setCommissionDialog(null);
          }}
        >
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {commissionDialog.scope === 'service'
                  ? commissionDialog.rule
                    ? 'Editar comissão do serviço'
                    : 'Definir comissão do serviço'
                  : commissionDialog.rule
                    ? 'Editar comissão por profissional'
                    : 'Nova comissão por profissional'}{' '}
                — {targetService.name}
              </DialogTitle>
            </DialogHeader>
            <CommissionRuleForm
              onClose={() => setCommissionDialog(null)}
              prefilledScope={{
                scopeType: commissionDialog.scope,
                serviceId: targetService.id,
              }}
              lockScope
              initialRule={commissionDialog.rule}
            />
          </DialogContent>
        </Dialog>
      )}
    </FormProvider>
  );
}
