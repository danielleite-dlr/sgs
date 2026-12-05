import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AccessSwitch } from '@/features/access/components/AccessSwitch';
import {
  useAdminCreateGroupMutation,
  useAdminUpdateGroupMutation,
  type AdminGroup,
  type AdminModule,
  type AdminModuleChangePreviewInput,
} from '../api/admin-groups.api';
import { cascadeMessage, dependentDisabledReason, toggleModule } from '../lib/module-state';
import { ModuleChangeConfirmDialog } from './ModuleChangeConfirmDialog';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Ausente = novo grupo. */
  group?: AdminGroup | null;
  modules: AdminModule[];
}

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/**
 * Fase 13 — criar/editar grupo (só o master abre). Um liga/desliga por módulo;
 * dependente travado enquanto o base está desligado; desligar o base desliga o
 * dependente com aviso. Mudança de módulos em grupo com empresas passa pela
 * confirmação de impacto antes de gravar.
 */
export function GroupFormDialog({ open, onOpenChange, group, modules }: Props) {
  const [name, setName] = useState('');
  const [enabled, setEnabled] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmInput, setConfirmInput] = useState<AdminModuleChangePreviewInput | null>(null);
  const [createGroup, { loading: creating }] = useAdminCreateGroupMutation();
  const [updateGroup, { loading: updating }] = useAdminUpdateGroupMutation();

  useEffect(() => {
    if (!open) return;
    setName(group?.name ?? '');
    setEnabled(group?.enabledModules ?? []);
    setNotice(null);
    setNameError(null);
    setFormError(null);
    setConfirmInput(null);
  }, [open, group]);

  function onToggle(id: string, on: boolean) {
    const r = toggleModule(enabled, id, on, modules);
    if ('blocked' in r) {
      setNotice(r.blocked);
      return;
    }
    setEnabled(r.next);
    setNotice(cascadeMessage(r.cascaded, id, modules));
  }

  function showErrors(errors: { message: string; field?: string | null }[]): boolean {
    if (errors.length === 0) return false;
    const e = errors[0];
    if (e.field === 'name') setNameError(e.message);
    else setFormError(e.message);
    return true;
  }

  async function save() {
    setNameError(null);
    setFormError(null);
    try {
      if (!group) {
        const res = await createGroup({ variables: { input: { name, enabledModules: enabled } } });
        const payload = res.data?.adminCreateGroup;
        if (!payload || showErrors(payload.errors)) {
          if (!payload) setFormError('Não foi possível salvar o grupo.');
          return;
        }
        toast.success('Grupo criado.');
        onOpenChange(false);
        return;
      }
      const modulesChanged = !sameSet(enabled, group.enabledModules);
      const res = await updateGroup({
        variables: {
          input: {
            groupId: group.id,
            name: name !== group.name ? name : null,
            enabledModules: modulesChanged ? enabled : null,
          },
        },
      });
      const payload = res.data?.adminUpdateGroup;
      if (!payload || showErrors(payload.errors)) {
        if (!payload) setFormError('Não foi possível salvar o grupo.');
        return;
      }
      toast.success('Grupo salvo.');
      setConfirmInput(null);
      onOpenChange(false);
    } catch {
      setFormError('Não foi possível salvar o grupo.');
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setNameError('Informe o nome do grupo.');
      return;
    }
    const needsConfirm =
      !!group && group.orgCount > 0 && !sameSet(enabled, group.enabledModules);
    if (needsConfirm) {
      setConfirmInput({ scope: 'GROUP', groupId: group.id, enabledModules: enabled });
      return;
    }
    void save();
  }

  const saving = creating || updating;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{group ? 'Editar grupo' : 'Novo grupo'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            {formError && (
              <p className="text-sm text-error-600" role="alert">
                {formError}
              </p>
            )}
            <div className="space-y-1">
              <Label htmlFor="groupName">Nome do grupo</Label>
              <Input
                id="groupName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={!!nameError}
              />
              {nameError && <p className="text-sm text-error-600">{nameError}</p>}
            </div>
            <fieldset className="space-y-1">
              <legend className="text-sm font-medium text-neutral-800">Módulos</legend>
              <ul className="divide-y divide-neutral-200 rounded-md border border-neutral-200">
                {modules.map((m) => {
                  const reason = dependentDisabledReason(m.id, enabled, modules);
                  const reasonId = `group-module-reason-${m.id}`;
                  return (
                    <li key={m.id} className="flex items-center justify-between px-3 py-1">
                      <div>
                        <span className="text-sm text-neutral-800">{m.label}</span>
                        {reason && (
                          <span id={reasonId} className="block text-xs text-neutral-500">
                            {reason}
                          </span>
                        )}
                      </div>
                      <AccessSwitch
                        checked={enabled.includes(m.id)}
                        onChange={(next) => onToggle(m.id, next)}
                        label={m.label}
                        disabled={!!reason}
                        describedBy={reason ? reasonId : undefined}
                        testId={`group-module-${m.id}`}
                      />
                    </li>
                  );
                })}
              </ul>
              {notice && (
                <p role="status" className="text-sm text-warning-700">
                  {notice}
                </p>
              )}
            </fieldset>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 size={16} className="mr-2 animate-spin" aria-hidden="true" />}
                Salvar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <ModuleChangeConfirmDialog
        open={!!confirmInput}
        input={confirmInput}
        onCancel={() => setConfirmInput(null)}
        onConfirm={() => void save()}
        confirming={updating}
      />
    </>
  );
}
