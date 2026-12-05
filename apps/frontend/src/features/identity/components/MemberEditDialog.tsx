import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@apollo/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { ShieldCheck } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useAccess, useModuleEnabled } from '@/features/access/access-hooks';
import { MemberAccessPanel } from '@/features/access/components/MemberAccessPanel';
import {
  UpdateMemberMutation,
  ROLE_OPTIONS,
  SENIORITY_OPTIONS,
} from '@/features/catalog/api/members.api';
import type {
  AdminMemberData,
  UpdateMemberResult,
} from '@/features/catalog/api/members.api';
import { isAssistantRole } from '../assistant-role';
import { maskBrPhone, normalizeBrPhone } from '../member-validation';
import {
  PIX_KEY_TYPES,
  detectPixKeyType,
  maskPixKey,
  pixKeyError,
  toPixKeyPayload,
} from '../pix-key';
import { PixKeyField } from './PixKeyField';
import { MemberCategoriesField } from './MemberCategoriesField';

const REQUIRED = 'Este campo é obrigatório.';

/**
 * Telefone e Pix só são obrigatórios quando o membro já os tinha (não podem
 * ser apagados) ou quando o usuário digitou algo (então precisa ser válido).
 * Membros antigos, sem esses dados, continuam editáveis sem preenchê-los.
 */
function buildSchema(member: AdminMemberData) {
  return z.object({
    roleName: z.enum(ROLE_OPTIONS),
    isProfessional: z.boolean(),
    isBridalAssistant: z.boolean(),
    isFixed: z.boolean(),
    servesBridal: z.boolean(),
    seniorityTier: z.enum(SENIORITY_OPTIONS).nullable(),
    phone: z
      .string()
      .trim()
      .superRefine((v, ctx) => {
        if (!v) {
          if (member.phone) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: REQUIRED });
          }
          return;
        }
        if (normalizeBrPhone(v) === null) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Telefone inválido.' });
        }
      }),
    pixKeyType: z.enum(PIX_KEY_TYPES).nullable(),
    pixKey: z.string(),
    birthDate: z.string(),
    categoryIds: z.array(z.string()),
  }).superRefine((v, ctx) => {
    if (!v.pixKey.trim()) {
      if (member.pixKey) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: REQUIRED, path: ['pixKey'] });
      }
      return;
    }
    const pixError = pixKeyError(v.pixKeyType, v.pixKey);
    if (pixError) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: pixError, path: ['pixKey'] });
    }
  });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

export interface MemberEditDialogProps {
  member: AdminMemberData;
  open: boolean;
  onClose: () => void;
}

function defaultsFor(member: AdminMemberData): FormValues {
  return {
    roleName: member.roleName as FormValues['roleName'],
    isProfessional: member.isProfessional,
    isBridalAssistant: member.isBridalAssistant ?? false,
    isFixed: member.isFixed ?? false,
    servesBridal: member.servesBridal ?? false,
    seniorityTier: (member.seniorityTier ?? null) as FormValues['seniorityTier'],
    phone: maskBrPhone(member.phone ?? ''),
    pixKeyType: detectPixKeyType(member.pixKey),
    pixKey: maskPixKey(detectPixKeyType(member.pixKey), member.pixKey ?? ''),
    birthDate: member.birthDate ? member.birthDate.slice(0, 10) : '',
    categoryIds: (member.categories ?? []).map((c) => c.id),
  };
}

export function MemberEditDialog({ member, open, onClose }: MemberEditDialogProps) {
  const { t } = useTranslation();

  const schema = useMemo(() => buildSchema(member), [member]);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultsFor(member),
  });

  // Re-sync when the dialog is (re)opened for a different member.
  useEffect(() => {
    if (open) {
      form.reset(defaultsFor(member));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, member.id]);

  const roleName = form.watch('roleName');
  const canManageAccess = useAccess()?.canManageAccess === true;
  const [accessOpen, setAccessOpen] = useState(false);
  const isProfessionalChecked = form.watch('isProfessional');
  // Papel PROFESSIONAL implica profissional (o backend também força).
  const assistant = isAssistantRole(roleName);
  const isProfessional = !assistant && (roleName === 'PROFESSIONAL' || isProfessionalChecked);
  // Fase 13: sem Eventos e noivas, os campos de noiva somem (o que já está gravado
  // fica como está) e o papel Assistente só aparece para quem já é Assistente.
  const eventosOn = useModuleEnabled('eventos');
  const roleOptions =
    eventosOn || isAssistantRole(member.roleName)
      ? ROLE_OPTIONS
      : ROLE_OPTIONS.filter((r) => !isAssistantRole(r));

  const [updateMember, { loading }] = useMutation<UpdateMemberResult>(
    UpdateMemberMutation,
    {
      update(cache) {
        cache.evict({ fieldName: 'allMembers' });
        cache.evict({ fieldName: 'members' });
        cache.evict({
          id: cache.identify({ __typename: 'Member', id: member.id }),
        });
        cache.gc();
      },
    },
  );

  async function onSubmit(values: FormValues) {
    const isAssistant = isAssistantRole(values.roleName);
    const professional =
      !isAssistant && (values.roleName === 'PROFESSIONAL' || values.isProfessional);
    const input: Record<string, unknown> = isAssistant
      ? {
          id: member.id,
          roleName: 'ASSISTANT',
          isProfessional: true,
          isBridalAssistant: true,
          isFixed: false,
          servesBridal: false,
          seniorityTier: null,
        }
      : {
          id: member.id,
          roleName: values.roleName,
          isProfessional: professional,
          isBridalAssistant: professional ? values.isBridalAssistant : false,
          isFixed: professional ? values.isFixed : false,
          servesBridal: professional ? values.servesBridal : false,
          seniorityTier: professional ? values.seniorityTier : null,
        };

    const phone = values.phone.trim();
    if (phone) {
      const normalized = normalizeBrPhone(phone);
      if (normalized && normalized !== member.phone) input.phone = normalized;
    }
    if (values.pixKey.trim() && values.pixKeyType) {
      const pixKey = toPixKeyPayload(values.pixKeyType, values.pixKey);
      if (pixKey !== member.pixKey) input.pixKey = pixKey;
    }

    const originalBirth = member.birthDate ? member.birthDate.slice(0, 10) : '';
    if (values.birthDate !== originalBirth) {
      input.birthDate = values.birthDate ? `${values.birthDate}T00:00:00.000Z` : null;
    }
    if (professional) input.categoryIds = values.categoryIds;

    const res = await updateMember({ variables: { input } });
    const errors = res.data?.updateMember.errors ?? [];
    if (errors.length) {
      if (errors[0].field) {
        form.setError(errors[0].field as keyof FormValues, {
          message: errors[0].message,
        });
      } else {
        toast.error(errors[0].message);
      }
      return;
    }
    toast.success(t('team.toasts.memberUpdated', { name: member.displayName }));
    onClose();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {t('team.editDialog.title', { name: member.displayName })}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('team.editDialog.phoneLabel')}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="tel"
                      inputMode="numeric"
                      autoComplete="off"
                      onChange={(e) => field.onChange(maskBrPhone(e.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <PixKeyField
              idPrefix="member-edit-pix"
              label={t('team.editDialog.pixLabel')}
              type={form.watch('pixKeyType')}
              value={form.watch('pixKey')}
              onTypeChange={(next) => form.setValue('pixKeyType', next)}
              onValueChange={(next) =>
                form.setValue('pixKey', next, { shouldValidate: form.formState.isSubmitted })
              }
              error={form.formState.errors.pixKey?.message}
            />

            <FormField
              control={form.control}
              name="birthDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('team.editDialog.birthLabel')}</FormLabel>
                  <FormControl>
                    <Input {...field} type="date" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="roleName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('team.editDialog.roleLabel')}</FormLabel>
                  <FormControl>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger aria-label={t('team.editDialog.roleLabel')}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {roleOptions.map((role) => (
                          <SelectItem key={role} value={role}>
                            {t(`team.roles.${role}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {assistant && (
              <p
                role="note"
                data-testid="assistant-role-hint"
                className="rounded-md border border-neutral-300 bg-neutral-50 p-3 text-sm text-neutral-800"
              >
                {t('team.editDialog.assistantRoleHint')}
              </p>
            )}

            {roleName !== 'PROFESSIONAL' && !assistant && (
              <FormField
                control={form.control}
                name="isProfessional"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="member-edit-is-professional"
                        checked={field.value}
                        onChange={(e) => {
                          field.onChange(e.target.checked);
                          if (!e.target.checked) {
                            form.setValue('seniorityTier', null);
                          }
                        }}
                      />
                      <Label htmlFor="member-edit-is-professional">
                        {t('team.editDialog.isProfessionalLabel')}
                      </Label>
                    </div>
                  </FormItem>
                )}
              />
            )}

            {isProfessional && (
              <MemberCategoriesField
                idPrefix="member-edit-category"
                value={form.watch('categoryIds')}
                onChange={(next) => form.setValue('categoryIds', next)}
                error={form.formState.errors.categoryIds?.message}
              />
            )}

            {isProfessional && eventosOn && (
              <FormField
                control={form.control}
                name="isBridalAssistant"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="member-bridal-assistant"
                        data-testid="member-bridal-assistant"
                        checked={field.value}
                        onChange={(e) => field.onChange(e.target.checked)}
                      />
                      <Label htmlFor="member-bridal-assistant">
                        {t('team.editDialog.isBridalAssistantLabel')}
                      </Label>
                    </div>
                    <p className="text-xs text-neutral-600">
                      {t('team.editDialog.isBridalAssistantHint')}
                    </p>
                  </FormItem>
                )}
              />
            )}

            {isProfessional && eventosOn && (
              <FormField
                control={form.control}
                name="isFixed"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="member-fixed"
                        data-testid="member-fixed"
                        checked={field.value}
                        onChange={(e) => field.onChange(e.target.checked)}
                      />
                      <Label htmlFor="member-fixed">
                        {t('team.editDialog.isFixedLabel')}
                      </Label>
                    </div>
                    <p className="text-xs text-neutral-600">
                      {t('team.editDialog.isFixedHint')}
                    </p>
                  </FormItem>
                )}
              />
            )}

            {isProfessional && eventosOn && (
              <FormField
                control={form.control}
                name="servesBridal"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="member-serves-bridal"
                        data-testid="member-serves-bridal"
                        checked={field.value}
                        onChange={(e) => field.onChange(e.target.checked)}
                      />
                      <Label htmlFor="member-serves-bridal">
                        {t('team.editDialog.servesBridalLabel')}
                      </Label>
                    </div>
                    <p className="text-xs text-neutral-600">
                      {t('team.editDialog.servesBridalHint')}
                    </p>
                  </FormItem>
                )}
              />
            )}

            {!assistant && (
            <FormField
              control={form.control}
              name="seniorityTier"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('team.editDialog.seniorityLabel')}</FormLabel>
                  <FormControl>
                    <Select
                      value={field.value ?? ''}
                      onValueChange={field.onChange}
                      disabled={!isProfessional}
                    >
                      <SelectTrigger aria-label={t('team.editDialog.seniorityLabel')}>
                        <SelectValue
                          placeholder={t('team.editDialog.seniorityPlaceholder')}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {SENIORITY_OPTIONS.map((tier) => (
                          <SelectItem key={tier} value={tier}>
                            {t(`team.seniority.${tier}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            )}

            {roleName !== member.roleName && (
              <p
                role="status"
                className="rounded-md border border-neutral-300 bg-neutral-50 p-3 text-sm text-neutral-800"
              >
                {t('access.roleChangeWarning')}
              </p>
            )}

            <DialogFooter>
              {canManageAccess && !assistant && !isAssistantRole(member.roleName) && (
                <Button
                  type="button"
                  variant="outline"
                  className="sm:mr-auto"
                  onClick={() => setAccessOpen(true)}
                >
                  <ShieldCheck className="mr-2 h-4 w-4" aria-hidden="true" />
                  {t('access.shortcut')}
                </Button>
              )}
              <Button type="button" variant="outline" onClick={onClose}>
                {t('team.editDialog.cancel')}
              </Button>
              <Button type="submit" disabled={loading}>
                {loading
                  ? t('team.editDialog.submitting')
                  : t('team.editDialog.submit')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
      {canManageAccess && (
        <Sheet open={accessOpen} onOpenChange={setAccessOpen}>
          <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
            <SheetHeader>
              <SheetTitle>{t('access.openFor', { name: member.displayName })}</SheetTitle>
              <SheetDescription className="sr-only">{t('access.subtitle')}</SheetDescription>
            </SheetHeader>
            <div className="mt-3">
              <MemberAccessPanel memberId={member.id} />
            </div>
          </SheetContent>
        </Sheet>
      )}
    </Dialog>
  );
}
