import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import {
  TenantContextService,
  isUuid,
} from '../database/tenant-context.service';
import { recordAudit } from '../common/audit-log';
import type { UserError } from '../auth/dto/auth.payload';
import {
  MODULES,
  MODULE_IDS,
  isModuleId,
  type ModuleId,
} from '../authz/modules/module-catalog';
import {
  applyModuleChange,
  effectiveModules,
  type ModuleOverride,
} from '../authz/modules/module-resolve';
import { AdminService } from './admin.service';
import {
  hiddenDataMessage,
  metricsFor,
  type HiddenMetric,
} from './admin-module-text';

/** Grupo padrão (Studio de noivas), semeado pela migração da fase 13. */
export const DEFAULT_GROUP_ID = '01940000-0013-7000-8000-000000000001';

const PREVIEW_ORG_LIMIT = 20;

export interface AdminGroupDto {
  id: string;
  name: string;
  enabledModules: string[];
  orgCount: number;
}

export interface CascadeDto {
  moduleId: string;
  because: string;
}

export interface GroupPayload {
  group: AdminGroupDto | null;
  cascaded: CascadeDto[];
  errors: UserError[];
}

export interface OrganizationModulesPayload {
  organizationId: string | null;
  effectiveModules: string[];
  cascaded: CascadeDto[];
  errors: UserError[];
}

export interface ModulePreview {
  affectedOrgCount: number;
  turningOff: string[];
  turningOn: string[];
  cascaded: CascadeDto[];
  hidden: { organizationId: string; tradeName: string; message: string }[];
  hiddenMoreCount: number;
  dependencyError: string | null;
}

interface GroupOrgRow {
  organization_id: string;
  trade_name: string;
  module_overrides: ModuleOverride[] | null;
}

const err = (code: string, message: string, field?: string): UserError => ({
  code,
  message,
  ...(field ? { field } : {}),
});

/**
 * AdminGroupsService — grupos de empresa, exceções por empresa, troca de grupo,
 * pré-visualização e auditoria (fase 13).
 *
 * Quem pode o quê (master x admin) é decidido no resolver. Aqui só regra de
 * negócio. Nada é cacheado: a próxima ação da empresa já lê o banco.
 */
@Injectable()
export class AdminGroupsService {
  private readonly logger = new Logger(AdminGroupsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenant: TenantContextService,
    private readonly admin: AdminService,
  ) {}

  listModules() {
    return MODULES.map(({ id, label, requires }) => ({
      id,
      label,
      requires: [...requires],
    }));
  }

  async listGroups(adminUserId: string): Promise<AdminGroupDto[]> {
    const rows = await this.prisma.$queryRaw<
      {
        id: string;
        name: string;
        enabled_modules: string[];
        org_count: bigint;
      }[]
    >`SELECT * FROM admin_list_groups(${adminUserId}::uuid)`;
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      enabledModules: orderModules(r.enabled_modules),
      orgCount: Number(r.org_count),
    }));
  }

  async createGroup(
    adminUserId: string,
    input: { name: string; enabledModules: string[] },
  ): Promise<GroupPayload> {
    const name = (input.name ?? '').trim();
    const nameError = await this.checkName(name, null);
    if (nameError) return { group: null, cascaded: [], errors: [nameError] };

    const closed = this.closeDesired([], input.enabledModules);
    if ('error' in closed) {
      return { group: null, cascaded: [], errors: [closed.error] };
    }

    const id = await this.prisma.$transaction(async (tx) => {
      const g = await tx.companyGroup.create({ data: { name } });
      if (closed.next.length > 0) {
        await tx.companyGroupModule.createMany({
          data: closed.next.map((moduleId) => ({ groupId: g.id, moduleId })),
        });
      }
      return g.id;
    });

    this.logger.log(
      JSON.stringify({
        event: 'group_created',
        admin: adminUserId,
        group: id,
        modules: closed.next,
      }),
    );
    return {
      group: { id, name, enabledModules: closed.next, orgCount: 0 },
      cascaded: closed.cascaded,
      errors: [],
    };
  }

  async updateGroup(
    adminUserId: string,
    input: {
      groupId: string;
      name?: string | null;
      enabledModules?: string[] | null;
    },
  ): Promise<GroupPayload & { errors: UserError[] }> {
    if (!isUuid(input.groupId)) return this.groupNotFound();
    const current = await this.prisma.companyGroup.findUnique({
      where: { id: input.groupId },
      include: { modules: true },
    });
    if (!current) return this.groupNotFound();

    let name = current.name;
    if (input.name !== undefined && input.name !== null) {
      name = input.name.trim();
      const nameError = await this.checkName(name, current.id);
      if (nameError) return { group: null, cascaded: [], errors: [nameError] };
    }

    const from = orderModules(current.modules.map((m) => m.moduleId));
    let to = from;
    let cascaded: CascadeDto[] = [];
    if (input.enabledModules !== undefined && input.enabledModules !== null) {
      const closed = this.closeDesired(from, input.enabledModules);
      if ('error' in closed) {
        return { group: null, cascaded: [], errors: [closed.error] };
      }
      to = closed.next;
      cascaded = closed.cascaded;
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.companyGroup.update({
        where: { id: current.id },
        data: { name, updatedAt: new Date() },
      });
      await tx.companyGroupModule.deleteMany({
        where: { groupId: current.id },
      });
      if (to.length > 0) {
        await tx.companyGroupModule.createMany({
          data: to.map((moduleId) => ({ groupId: current.id, moduleId })),
        });
      }
    });

    const orgs = await this.groupOrgs(adminUserId, current.id);
    const errors: UserError[] = [];
    const changed = from.join(',') !== to.join(',');
    if (changed) {
      for (const org of orgs) {
        try {
          await this.tenant.runWithTenant(org.organization_id, (tx) =>
            recordAudit(tx, {
              orgId: org.organization_id,
              actorMemberId: null,
              action: 'group_modules_changed',
              entityType: 'company_group',
              entityId: current.id,
              metadata: {
                actorUserId: adminUserId,
                source: 'platform_admin',
                from,
                to,
                cascaded,
              },
            }),
          );
        } catch (e) {
          this.logger.error(
            `audit group_modules_changed falhou org=${org.organization_id}: ${(e as Error).message}`,
          );
          errors.push(
            err(
              'AUDIT_FAILED',
              `Mudança aplicada, mas a auditoria falhou para ${org.trade_name}.`,
            ),
          );
        }
      }
      this.logger.log(
        JSON.stringify({
          event: 'group_modules_changed',
          admin: adminUserId,
          group: current.id,
          affectedOrgs: orgs.length,
          from,
          to,
        }),
      );
    }

    return {
      group: {
        id: current.id,
        name,
        enabledModules: to,
        orgCount: orgs.length,
      },
      cascaded,
      errors,
    };
  }

  async deleteGroup(
    adminUserId: string,
    groupId: string,
  ): Promise<{ deleted: boolean; errors: UserError[] }> {
    if (groupId === DEFAULT_GROUP_ID) {
      return {
        deleted: false,
        errors: [err('GROUP_DEFAULT', 'O grupo padrão não pode ser excluído.')],
      };
    }
    if (!isUuid(groupId)) {
      return {
        deleted: false,
        errors: [err('GROUP_NOT_FOUND', 'Grupo não encontrado.')],
      };
    }
    const groups = await this.listGroups(adminUserId);
    const group = groups.find((g) => g.id === groupId);
    if (!group) {
      return {
        deleted: false,
        errors: [err('GROUP_NOT_FOUND', 'Grupo não encontrado.')],
      };
    }
    if (group.orgCount > 0) {
      return {
        deleted: false,
        errors: [
          err(
            'GROUP_IN_USE',
            `Este grupo tem ${group.orgCount} empresas. Mude as empresas de grupo antes de excluir.`,
          ),
        ],
      };
    }
    await this.prisma.companyGroup.delete({ where: { id: groupId } });
    this.logger.log(
      JSON.stringify({
        event: 'group_deleted',
        admin: adminUserId,
        group: groupId,
      }),
    );
    return { deleted: true, errors: [] };
  }

  async setOrganizationGroup(
    adminUserId: string,
    input: { organizationId: string; groupId: string },
  ): Promise<OrganizationModulesPayload> {
    if (!isUuid(input.organizationId)) return this.orgNotFound();
    if (!isUuid(input.groupId))
      return this.orgError('GROUP_NOT_FOUND', 'Grupo não encontrado.');
    const group = await this.prisma.companyGroup.findUnique({
      where: { id: input.groupId },
      select: { id: true },
    });
    if (!group)
      return this.orgError('GROUP_NOT_FOUND', 'Grupo não encontrado.');

    const done = await this.tenant.runWithTenant(
      input.organizationId,
      async (tx) => {
        const org = await tx.organization.findUnique({
          where: { id: input.organizationId },
          select: { groupId: true },
        });
        if (!org) return null;
        await tx.organization.update({
          where: { id: input.organizationId },
          data: { groupId: input.groupId },
        });
        await recordAudit(tx, {
          orgId: input.organizationId,
          actorMemberId: null,
          action: 'org_group_changed',
          entityType: 'organization',
          entityId: input.organizationId,
          metadata: {
            actorUserId: adminUserId,
            source: 'platform_admin',
            fromGroupId: org.groupId,
            toGroupId: input.groupId,
          },
        });
        return { from: org.groupId };
      },
    );
    if (!done) return this.orgNotFound();

    this.logger.log(
      JSON.stringify({
        event: 'org_group_changed',
        admin: adminUserId,
        org: input.organizationId,
        from: done.from,
        to: input.groupId,
      }),
    );
    return {
      organizationId: input.organizationId,
      effectiveModules: await this.effectiveOf(input.organizationId),
      cascaded: [],
      errors: [],
    };
  }

  async setOrganizationModule(
    adminUserId: string,
    input: {
      organizationId: string;
      moduleId: string;
      enabled: boolean | null;
    },
  ): Promise<OrganizationModulesPayload> {
    if (!isUuid(input.organizationId)) return this.orgNotFound();
    if (!isModuleId(input.moduleId)) {
      return this.orgError(
        'MODULE_UNKNOWN',
        'Módulo desconhecido.',
        'moduleId',
      );
    }
    const moduleId: ModuleId = input.moduleId;

    const result = await this.tenant.runWithTenant(
      input.organizationId,
      async (tx) => {
        const org = await tx.organization.findUnique({
          where: { id: input.organizationId },
          select: { groupId: true },
        });
        if (!org) return { kind: 'not_found' as const };
        const groupModules = (
          await tx.companyGroupModule.findMany({
            where: { groupId: org.groupId },
          })
        ).map((m) => m.moduleId);
        const overrides = await tx.organizationModuleOverride.findMany({
          where: { organizationId: input.organizationId },
        });
        const groupSet = new Set(groupModules);
        const prev = effectiveModules(groupModules, overrides);

        const wanted =
          input.enabled === null ? groupSet.has(moduleId) : input.enabled;
        const desired = new Set<string>(prev);
        if (wanted) desired.add(moduleId);
        else desired.delete(moduleId);

        const change = applyModuleChange(prev, desired);
        if (!change.ok) {
          return {
            kind: 'dependency' as const,
            message: change.error.message,
          };
        }

        const touched: ModuleId[] = [
          moduleId,
          ...change.cascaded.map((c) => c.moduleId),
        ];
        for (const id of touched) {
          const value = change.next.has(id);
          if (value === groupSet.has(id)) {
            await tx.organizationModuleOverride.deleteMany({
              where: { organizationId: input.organizationId, moduleId: id },
            });
          } else {
            await tx.organizationModuleOverride.upsert({
              where: {
                organizationId_moduleId: {
                  organizationId: input.organizationId,
                  moduleId: id,
                },
              },
              create: {
                organizationId: input.organizationId,
                moduleId: id,
                enabled: value,
                updatedByUserId: adminUserId,
              },
              update: { enabled: value, updatedByUserId: adminUserId },
            });
          }
        }

        const from = orderModules(prev);
        const to = orderModules(change.next);
        await recordAudit(tx, {
          orgId: input.organizationId,
          actorMemberId: null,
          action: 'org_module_override_set',
          entityType: 'organization',
          entityId: input.organizationId,
          metadata: {
            actorUserId: adminUserId,
            source: 'platform_admin',
            moduleId,
            from,
            to,
            cascaded: change.cascaded,
          },
        });
        return {
          kind: 'ok' as const,
          from,
          to,
          cascaded: change.cascaded,
        };
      },
    );

    if (result.kind === 'not_found') return this.orgNotFound();
    if (result.kind === 'dependency') {
      return this.orgError('DEPENDENCY_REQUIRED', result.message, 'moduleId');
    }

    this.logger.log(
      JSON.stringify({
        event: 'org_module_override_set',
        admin: adminUserId,
        org: input.organizationId,
        moduleId,
        enabled: input.enabled,
        from: result.from,
        to: result.to,
        cascaded: result.cascaded,
      }),
    );
    return {
      organizationId: input.organizationId,
      effectiveModules: result.to,
      cascaded: result.cascaded,
      errors: [],
    };
  }

  async previewModuleChange(
    adminUserId: string,
    input: {
      scope: 'GROUP' | 'ORGANIZATION';
      groupId?: string | null;
      organizationId?: string | null;
      enabledModules: string[];
    },
  ): Promise<ModulePreview> {
    const empty: ModulePreview = {
      affectedOrgCount: 0,
      turningOff: [],
      turningOn: [],
      cascaded: [],
      hidden: [],
      hiddenMoreCount: 0,
      dependencyError: null,
    };

    type Target = {
      organizationId: string;
      tradeName: string;
      before: ReadonlySet<ModuleId>;
      after: ReadonlySet<ModuleId>;
    };
    const targets: Target[] = [];
    let turningOff: ModuleId[] = [];
    let turningOn: ModuleId[] = [];
    let cascaded: CascadeDto[] = [];

    if (input.scope === 'GROUP') {
      if (!input.groupId || !isUuid(input.groupId)) {
        return { ...empty, dependencyError: 'Grupo não encontrado.' };
      }
      const group = await this.prisma.companyGroup.findUnique({
        where: { id: input.groupId },
        include: { modules: true },
      });
      if (!group) return { ...empty, dependencyError: 'Grupo não encontrado.' };
      const prev = group.modules.map((m) => m.moduleId);
      const change = applyModuleChange(prev, input.enabledModules);
      if (!change.ok)
        return { ...empty, dependencyError: change.error.message };
      turningOff = change.turningOff;
      turningOn = change.turningOn;
      cascaded = change.cascaded;
      for (const org of await this.groupOrgs(adminUserId, group.id)) {
        const overrides = org.module_overrides ?? [];
        targets.push({
          organizationId: org.organization_id,
          tradeName: org.trade_name,
          before: effectiveModules(prev, overrides),
          after: effectiveModules(change.next, overrides),
        });
      }
    } else {
      if (!input.organizationId || !isUuid(input.organizationId)) {
        return { ...empty, dependencyError: 'Cliente não encontrado.' };
      }
      const clients = await this.admin.listClients(adminUserId);
      const client = clients.find(
        (c) => c.organizationId === input.organizationId,
      );
      if (!client)
        return { ...empty, dependencyError: 'Cliente não encontrado.' };
      const prev = client.effectiveModules;
      const change = applyModuleChange(prev, input.enabledModules);
      if (!change.ok)
        return { ...empty, dependencyError: change.error.message };
      turningOff = change.turningOff;
      turningOn = change.turningOn;
      cascaded = change.cascaded;
      targets.push({
        organizationId: client.organizationId,
        tradeName: client.tradeName,
        before: new Set(prev.filter(isModuleId)),
        after: change.next,
      });
    }

    const affected = targets.filter((t) => !sameSet(t.before, t.after));
    const losing = affected.filter((t) =>
      [...t.before].some((m) => !t.after.has(m)),
    );
    const shown = losing.slice(0, PREVIEW_ORG_LIMIT);

    const hidden: ModulePreview['hidden'] = [];
    if (shown.length > 0) {
      const rows = await this.prisma.$queryRaw<
        { organization_id: string; metric: string; total: bigint }[]
      >`SELECT * FROM admin_module_data_counts(${adminUserId}::uuid, ${shown.map((s) => s.organizationId)}::uuid[])`;
      const byOrg = new Map<string, Partial<Record<HiddenMetric, number>>>();
      for (const r of rows) {
        const m = byOrg.get(r.organization_id) ?? {};
        m[r.metric as HiddenMetric] = Number(r.total);
        byOrg.set(r.organization_id, m);
      }
      for (const t of shown) {
        const lost = [...t.before].filter((m) => !t.after.has(m));
        const allowed = new Set<string>(metricsFor(lost));
        const counts: Partial<Record<HiddenMetric, number>> = {};
        for (const [metric, n] of Object.entries(
          byOrg.get(t.organizationId) ?? {},
        )) {
          if (allowed.has(metric)) counts[metric as HiddenMetric] = n;
        }
        const message = hiddenDataMessage(t.tradeName, counts);
        if (message) {
          hidden.push({
            organizationId: t.organizationId,
            tradeName: t.tradeName,
            message,
          });
        }
      }
    }

    return {
      affectedOrgCount: affected.length,
      turningOff,
      turningOn,
      cascaded,
      hidden,
      hiddenMoreCount: Math.max(0, losing.length - shown.length),
      dependencyError: null,
    };
  }

  // ---- helpers ----

  private closeDesired(
    prev: readonly string[],
    desired: readonly string[],
  ): { next: ModuleId[]; cascaded: CascadeDto[] } | { error: UserError } {
    const unknown = desired.find((id) => !isModuleId(id));
    if (unknown !== undefined) {
      return {
        error: err(
          'MODULE_UNKNOWN',
          `Módulo desconhecido: ${unknown}.`,
          'enabledModules',
        ),
      };
    }
    const change = applyModuleChange(prev, desired);
    if (!change.ok) {
      return {
        error: err(
          'DEPENDENCY_REQUIRED',
          change.error.message,
          'enabledModules',
        ),
      };
    }
    return { next: orderModules(change.next), cascaded: change.cascaded };
  }

  private async checkName(
    name: string,
    ownId: string | null,
  ): Promise<UserError | null> {
    if (name.length < 2 || name.length > 80) {
      return err(
        'GROUP_NAME_INVALID',
        'O nome do grupo deve ter entre 2 e 80 caracteres.',
        'name',
      );
    }
    const clash = await this.prisma.companyGroup.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        ...(ownId ? { id: { not: ownId } } : {}),
      },
      select: { id: true },
    });
    return clash
      ? err('GROUP_NAME_TAKEN', 'Já existe um grupo com esse nome.', 'name')
      : null;
  }

  private async groupOrgs(
    adminUserId: string,
    groupId: string,
  ): Promise<GroupOrgRow[]> {
    return this.prisma.$queryRaw<GroupOrgRow[]>`
      SELECT * FROM admin_group_orgs(${adminUserId}::uuid, ${groupId}::uuid)`;
  }

  private async effectiveOf(organizationId: string): Promise<string[]> {
    return this.tenant.runWithTenant(organizationId, async (tx) => {
      const org = await tx.organization.findUnique({
        where: { id: organizationId },
        select: { groupId: true },
      });
      if (!org) return [];
      const group = await tx.companyGroupModule.findMany({
        where: { groupId: org.groupId },
      });
      const overrides = await tx.organizationModuleOverride.findMany({
        where: { organizationId },
      });
      return orderModules(
        effectiveModules(
          group.map((g) => g.moduleId),
          overrides,
        ),
      );
    });
  }

  private groupNotFound(): GroupPayload {
    return {
      group: null,
      cascaded: [],
      errors: [err('GROUP_NOT_FOUND', 'Grupo não encontrado.')],
    };
  }

  private orgNotFound(): OrganizationModulesPayload {
    return this.orgError('NOT_FOUND', 'Cliente não encontrado.');
  }

  private orgError(
    code: string,
    message: string,
    field?: string,
  ): OrganizationModulesPayload {
    return {
      organizationId: null,
      effectiveModules: [],
      cascaded: [],
      errors: [err(code, message, field)],
    };
  }
}

function orderModules(ids: Iterable<string>): ModuleId[] {
  const set = new Set(ids);
  return MODULE_IDS.filter((id) => set.has(id));
}

function sameSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}
