import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { ForbiddenException, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminGroupsService } from './admin-groups.service';
import { AdminLogsService, type AdminLogFilter } from './admin-logs.service';
import { PlatformAdminGuard } from '../authz/guards/platform-admin.guard';
import { PlatformAdmin } from '../authz/decorators/platform-admin.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../database/prisma.service';
import type { JwtAccessPayload } from '../auth/types';

/**
 * AdminResolver — painel de plataforma: cadastro e acompanhamento de clientes.
 *
 * O PlatformAdminGuard vale para a classe inteira. As operações mais sensíveis
 * — entrar no salão de um cliente e mexer em acesso de plataforma — pedem
 * permissão extra, conferida no banco a cada chamada e não pelo JWT: um token
 * emitido antes da revogação continuaria valendo por até 15 minutos.
 */
@Resolver()
@PlatformAdmin()
@UseGuards(PlatformAdminGuard)
export class AdminResolver {
  constructor(
    private readonly admin: AdminService,
    private readonly groups: AdminGroupsService,
    private readonly logs: AdminLogsService,
    private readonly prisma: PrismaService,
  ) {}

  @Query('adminClients')
  adminClients(@CurrentUser() user: JwtAccessPayload) {
    return this.admin.listClients(user.sub);
  }

  /**
   * Quick 261209-log: logs do painel. A classe toda já está sob
   * PlatformAdminGuard; a atividade ainda passa pela checagem no banco, dentro
   * da função SECURITY DEFINER.
   */
  @Query('adminActivityLog')
  adminActivityLog(
    @CurrentUser() user: JwtAccessPayload,
    @Args('filter') filter?: AdminLogFilter,
  ) {
    return this.logs.activity(user.sub, filter ?? {});
  }

  @Query('adminActivityActions')
  adminActivityActions(@CurrentUser() user: JwtAccessPayload) {
    return this.logs.actions(user.sub);
  }

  @Query('adminSystemLog')
  adminSystemLog(@Args('filter') filter?: AdminLogFilter) {
    return this.logs.system(filter ?? {});
  }

  @Mutation('adminCreateClient')
  adminCreateClient(
    @CurrentUser() user: JwtAccessPayload,
    @Args('input')
    input: {
      salonName: string;
      ownerName: string;
      ownerEmail: string;
      groupId: string;
    },
  ) {
    return this.admin.createClient(user.sub, input);
  }

  @Mutation('adminUpdateClient')
  adminUpdateClient(
    @CurrentUser() user: JwtAccessPayload,
    @Args('input')
    input: {
      organizationId: string;
      tradeName?: string;
      legalName?: string;
      email?: string;
      phone?: string | null;
      ownerName?: string;
    },
  ) {
    return this.admin.updateClient(user.sub, input);
  }

  @Mutation('adminSetClientStatus')
  adminSetClientStatus(
    @CurrentUser() user: JwtAccessPayload,
    @Args('input')
    input: { organizationId: string; status: 'active' | 'suspended' },
  ) {
    return this.admin.setClientStatus(
      user.sub,
      input.organizationId,
      input.status,
    );
  }

  @Mutation('adminResetClientPassword')
  adminResetClientPassword(
    @CurrentUser() user: JwtAccessPayload,
    @Args('input') input: { organizationId: string },
  ) {
    return this.admin.resetClientPassword(user.sub, input.organizationId);
  }

  @Mutation('adminSwitchToClient')
  async adminSwitchToClient(
    @CurrentUser() user: JwtAccessPayload,
    @Args('input') input: { organizationId: string },
  ) {
    await this.requireClientAccess(user.sub);
    return this.admin.switchToClient(
      { userId: user.sub, email: user.email },
      input.organizationId,
    );
  }

  @Query('adminPlatformUsers')
  async adminPlatformUsers(@CurrentUser() user: JwtAccessPayload) {
    await this.requireMaster(user.sub);
    return this.admin.listPlatformUsers(user.sub);
  }

  @Mutation('adminSetPlatformAccess')
  async adminSetPlatformAccess(
    @CurrentUser() user: JwtAccessPayload,
    @Args('input')
    input: {
      userId: string;
      isPlatformAdmin: boolean;
      canAccessClientOrgs: boolean;
    },
  ) {
    await this.requireMaster(user.sub);
    return this.admin.setPlatformAccess(user.sub, input);
  }

  @Query('adminModules')
  adminModules() {
    return this.groups.listModules();
  }

  @Query('adminGroups')
  adminGroups(@CurrentUser() user: JwtAccessPayload) {
    return this.groups.listGroups(user.sub);
  }

  @Query('adminModuleChangePreview')
  adminModuleChangePreview(
    @CurrentUser() user: JwtAccessPayload,
    @Args('input')
    input: {
      scope: 'GROUP' | 'ORGANIZATION';
      groupId?: string | null;
      organizationId?: string | null;
      enabledModules: string[];
    },
  ) {
    return this.groups.previewModuleChange(user.sub, input);
  }

  @Mutation('adminCreateGroup')
  async adminCreateGroup(
    @CurrentUser() user: JwtAccessPayload,
    @Args('input') input: { name: string; enabledModules: string[] },
  ) {
    await this.requireMaster(user.sub);
    return this.groups.createGroup(user.sub, input);
  }

  @Mutation('adminUpdateGroup')
  async adminUpdateGroup(
    @CurrentUser() user: JwtAccessPayload,
    @Args('input')
    input: {
      groupId: string;
      name?: string | null;
      enabledModules?: string[] | null;
    },
  ) {
    await this.requireMaster(user.sub);
    return this.groups.updateGroup(user.sub, input);
  }

  @Mutation('adminDeleteGroup')
  async adminDeleteGroup(
    @CurrentUser() user: JwtAccessPayload,
    @Args('groupId') groupId: string,
  ) {
    await this.requireMaster(user.sub);
    return this.groups.deleteGroup(user.sub, groupId);
  }

  @Mutation('adminSetOrganizationGroup')
  async adminSetOrganizationGroup(
    @CurrentUser() user: JwtAccessPayload,
    @Args('input') input: { organizationId: string; groupId: string },
  ) {
    const r = await this.groups.setOrganizationGroup(user.sub, input);
    return this.withClient(user.sub, r);
  }

  @Mutation('adminSetOrganizationModule')
  async adminSetOrganizationModule(
    @CurrentUser() user: JwtAccessPayload,
    @Args('input')
    input: {
      organizationId: string;
      moduleId: string;
      enabled?: boolean | null;
    },
  ) {
    const r = await this.groups.setOrganizationModule(user.sub, {
      ...input,
      enabled: input.enabled ?? null,
    });
    return this.withClient(user.sub, r);
  }

  private async withClient(
    adminUserId: string,
    r: {
      organizationId: string | null;
      cascaded: unknown[];
      errors: unknown[];
    },
  ) {
    return {
      client: r.organizationId
        ? await this.admin.getClient(adminUserId, r.organizationId)
        : null,
      cascaded: r.cascaded,
      errors: r.errors,
    };
  }

  private async requireMaster(userId: string): Promise<void> {
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isPlatformMaster: true },
    });
    if (!row?.isPlatformMaster) {
      throw new ForbiddenException('FORBIDDEN: platform master only');
    }
  }

  private async requireClientAccess(userId: string): Promise<void> {
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isPlatformMaster: true, canAccessClientOrgs: true },
    });
    if (!row?.isPlatformMaster && !row?.canAccessClientOrgs) {
      throw new ForbiddenException(
        'FORBIDDEN: sem permissão para acessar o salão de um cliente',
      );
    }
  }
}
