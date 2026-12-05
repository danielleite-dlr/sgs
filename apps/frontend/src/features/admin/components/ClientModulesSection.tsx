import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { NATIVE_SELECT_CLASS } from '@/lib/field-classes';
import { AccessSwitch } from '@/features/access/components/AccessSwitch';
import type { AdminClient } from '../api/admin.api';
import {
  useAdminGroupsQuery,
  useAdminModulesQuery,
  useAdminSetOrganizationGroupMutation,
  useAdminSetOrganizationModuleMutation,
  type AdminModuleCascade,
  type AdminModuleChangePreviewInput,
} from '../api/admin-groups.api';
import {
  cascadeMessage,
  closeModules,
  dependentDisabledReason,
  isException,
  toggleModule,
  type ModuleInfo,
} from '../lib/module-state';
import { ModuleChangeConfirmDialog } from './ModuleChangeConfirmDialog';

interface Props {
  client: AdminClient;
}

type Pending =
  | { kind: 'module'; moduleId: string; enabled: boolean | null }
  | { kind: 'group'; groupId: string };

/** Módulos da empresa num grupo novo, mantendo as exceções dela (D-13). */
function effectiveInGroup(
  groupModules: readonly string[],
  exceptions: AdminClient['moduleExceptions'],
  modules: readonly ModuleInfo[],
): string[] {
  const set = new Set(groupModules);
  for (const e of exceptions) {
    if (e.enabled) set.add(e.moduleId);
    else set.delete(e.moduleId);
  }
  return closeModules([...set], modules);
}

function cascadeText(cascaded: readonly AdminModuleCascade[], modules: readonly ModuleInfo[]) {
  const byBase = new Map<string, string[]>();
  for (const c of cascaded) byBase.set(c.because, [...(byBase.get(c.because) ?? []), c.moduleId]);
  return [...byBase]
    .map(([base, ids]) => cascadeMessage(ids, base, modules))
    .filter(Boolean)
    .join(' ');
}

/**
 * Fase 13 (D-13, D-14) — grupo e módulos de uma empresa no /admin. Qualquer admin
 * da plataforma usa. Os módulos vêm do grupo; o que muda só para a empresa aparece
 * como exceção. Desligar algo ou trocar de grupo passa pela confirmação do que fica
 * oculto; ligar grava direto.
 */
export function ClientModulesSection({ client }: Props) {
  const { data: modulesData } = useAdminModulesQuery();
  const { data: groupsData } = useAdminGroupsQuery();
  const [setModule, { loading: savingModule }] = useAdminSetOrganizationModuleMutation();
  const [setGroup, { loading: savingGroup }] = useAdminSetOrganizationGroupMutation();
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirmInput, setConfirmInput] = useState<AdminModuleChangePreviewInput | null>(null);

  const modules = modulesData?.adminModules ?? [];
  const groups = groupsData?.adminGroups ?? [];
  const groupModules = groups.find((g) => g.id === client.groupId)?.enabledModules ?? [];
  const effective = client.effectiveModules;

  async function write(action: Pending) {
    const organizationId = client.organizationId;
    try {
      const res =
        action.kind === 'module'
          ? (
              await setModule({
                variables: {
                  input: { organizationId, moduleId: action.moduleId, enabled: action.enabled },
                },
              })
            ).data?.adminSetOrganizationModule
          : (await setGroup({ variables: { input: { organizationId, groupId: action.groupId } } }))
              .data?.adminSetOrganizationGroup;
      if (!res || res.errors.length > 0) {
        toast.error(res?.errors[0]?.message ?? 'Não foi possível salvar os módulos.');
        return;
      }
      const cascade = cascadeText(res.cascaded, modules);
      setNotice(cascade || null);
      toast.success(action.kind === 'group' ? 'Grupo da empresa alterado.' : 'Módulos salvos.');
    } catch {
      toast.error('Não foi possível salvar os módulos.');
    } finally {
      setPending(null);
      setConfirmInput(null);
    }
  }

  function onToggle(id: string, on: boolean) {
    const r = toggleModule(effective, id, on, modules);
    if ('blocked' in r) {
      setNotice(r.blocked);
      return;
    }
    setNotice(null);
    const inGroup = groupModules.includes(id);
    // Igual ao grupo → remove a exceção (null); diferente → grava a exceção.
    const enabled = on === inGroup ? null : on;
    const action: Pending = { kind: 'module', moduleId: id, enabled };
    if (on) {
      void write(action);
      return;
    }
    setPending(action);
    setConfirmInput({
      scope: 'ORGANIZATION',
      organizationId: client.organizationId,
      enabledModules: r.next,
    });
  }

  function onGroupChange(groupId: string) {
    if (!groupId || groupId === client.groupId) return;
    const target = groups.find((g) => g.id === groupId);
    if (!target) return;
    setNotice(null);
    setPending({ kind: 'group', groupId });
    setConfirmInput({
      scope: 'ORGANIZATION',
      organizationId: client.organizationId,
      enabledModules: effectiveInGroup(target.enabledModules, client.moduleExceptions, modules),
    });
  }

  const saving = savingModule || savingGroup;

  return (
    <section aria-labelledby="client-modules-title" className="space-y-3">
      <div>
        <h3 id="client-modules-title" className="text-sm font-semibold text-neutral-800">
          Módulos da empresa
        </h3>
        <p className="text-xs text-neutral-500">
          Herdados do grupo. O que muda só para esta empresa aparece como exceção.
        </p>
      </div>

      <div className="space-y-1">
        <Label htmlFor="client-group">Grupo</Label>
        <select
          id="client-group"
          data-testid="client-group"
          className={NATIVE_SELECT_CLASS}
          value={client.groupId}
          disabled={saving}
          onChange={(e) => onGroupChange(e.target.value)}
        >
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      <ul className="divide-y divide-neutral-200 rounded-md border border-neutral-200">
        {modules.map((m) => {
          const reason = dependentDisabledReason(m.id, effective, modules);
          const reasonId = `client-module-reason-${m.id}`;
          return (
            <li key={m.id} className="flex items-center justify-between px-3 py-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-neutral-800">{m.label}</span>
                {isException(groupModules, effective, m.id) && (
                  <Badge variant="accent" data-testid={`client-module-exception-${m.id}`}>
                    exceção
                  </Badge>
                )}
                {reason && (
                  <span id={reasonId} className="block w-full text-xs text-neutral-500">
                    {reason}
                  </span>
                )}
              </div>
              <AccessSwitch
                checked={effective.includes(m.id)}
                onChange={(next) => onToggle(m.id, next)}
                label={m.label}
                disabled={!!reason || saving}
                describedBy={reason ? reasonId : undefined}
                testId={`client-module-${m.id}`}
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

      <ModuleChangeConfirmDialog
        open={!!confirmInput}
        input={confirmInput}
        onCancel={() => {
          setPending(null);
          setConfirmInput(null);
        }}
        onConfirm={() => pending && void write(pending)}
        confirming={saving}
      />
    </section>
  );
}
