import { RequireAccess } from '../authz/decorators/require-access.decorator';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
  CurrentTenant,
  TenantContext,
} from '../authz/decorators/current-tenant.decorator';
import { RequirePermission } from '../authz/decorators/require-permission.decorator';
import { PERMISSIONS } from '../authz/permissions.catalog';
import {
  ContractsService,
  type CreateContractInput,
  type UpdateContractInput,
} from './contracts.service';
import {
  ContractSettingsService,
  type UpdateContractSettingsInput,
} from './contract-settings.service';

/*
 * Fase 10: Noivas e Contratos se abrem um pelo outro (ContractLinkCard), por isso o
 * porteiro é OU (NOIVAS_CONTRATOS); desligar só um esconde menu e rota, a API segue
 * servindo pelo outro (limite registrado em 10-05-SUMMARY).
 */
@Resolver()
export class ContractsResolver {
  constructor(
    private readonly settings: ContractSettingsService,
    private readonly contracts: ContractsService,
  ) {}

  @Query('contracts')
  @RequireAccess('NOIVAS_CONTRATOS')
  @RequirePermission(PERMISSIONS.CONTRACT_READ)
  list(
    @CurrentTenant() tenant: TenantContext,
    @Args('status') status?: string,
    @Args('derived') derived?: string,
  ) {
    return this.contracts.list(tenant.organizationId, { status, derived });
  }

  // Os números do topo não seguem o filtro da lista: são o retrato do todo.
  @Query('contractsSummary')
  @RequireAccess('NOIVAS_CONTRATOS')
  @RequirePermission(PERMISSIONS.CONTRACT_READ)
  summary(@CurrentTenant() tenant: TenantContext) {
    return this.contracts.summary(tenant.organizationId);
  }

  @Query('contract')
  @RequireAccess('NOIVAS_CONTRATOS')
  @RequirePermission(PERMISSIONS.CONTRACT_READ)
  get(@CurrentTenant() tenant: TenantContext, @Args('id') id: string) {
    return this.contracts.get(tenant.organizationId, id);
  }

  @Query('contractReadiness')
  @RequireAccess('NOIVAS_CONTRATOS')
  @RequirePermission(PERMISSIONS.CONTRACT_READ)
  readiness(@CurrentTenant() tenant: TenantContext, @Args('id') id: string) {
    return this.contracts.readiness(tenant.organizationId, id);
  }

  @Mutation('createContract')
  @RequireAccess('criar-contrato')
  @RequirePermission(PERMISSIONS.CONTRACT_WRITE)
  create(@CurrentTenant() tenant: TenantContext, @Args('input') input: CreateContractInput) {
    return this.contracts.create(tenant.organizationId, tenant.memberId, input);
  }

  @Mutation('updateContract')
  @RequireAccess('criar-contrato')
  @RequirePermission(PERMISSIONS.CONTRACT_WRITE)
  update(
    @CurrentTenant() tenant: TenantContext,
    @Args('id') id: string,
    @Args('input') input: UpdateContractInput,
  ) {
    return this.contracts.update(tenant.organizationId, tenant.memberId, id, input);
  }

  @Mutation('generateContractLink')
  @RequireAccess('criar-contrato')
  @RequirePermission(PERMISSIONS.CONTRACT_WRITE)
  generateLink(@CurrentTenant() tenant: TenantContext, @Args('id') id: string) {
    return this.contracts.generateLink(tenant.organizationId, tenant.memberId, id);
  }

  // Mesma permissão de gerar o link: quem pode mandar a cliente assinar pode registrar
  // que ela assinou. Fica gravado quem marcou.
  @Mutation('markContractSigned')
  @RequireAccess('criar-contrato')
  @RequirePermission(PERMISSIONS.CONTRACT_WRITE)
  markContractSigned(
    @CurrentTenant() tenant: TenantContext,
    @Args('id') id: string,
    @Args('signedAt') signedAt: Date,
    @Args('note') note?: string,
  ) {
    return this.contracts.markSigned(
      tenant.organizationId,
      tenant.memberId,
      id,
      new Date(signedAt),
      note ?? null,
    );
  }

  // O mesmo caminho em lote: quem assinou no papel costuma ter uma pilha de contrato
  // para regularizar de uma vez, não um.
  @Mutation('markContractsSigned')
  @RequireAccess('criar-contrato')
  @RequirePermission(PERMISSIONS.CONTRACT_WRITE)
  markContractsSigned(
    @CurrentTenant() tenant: TenantContext,
    @Args('ids') ids: string[],
    @Args('signedAt') signedAt: Date,
    @Args('note') note?: string,
  ) {
    return this.contracts.markSignedMany(
      tenant.organizationId,
      tenant.memberId,
      ids,
      new Date(signedAt),
      note ?? null,
    );
  }

  @Query('contractSettings')
  @RequireAccess('NOIVAS_CONTRATOS')
  @RequirePermission(PERMISSIONS.CONTRACT_READ)
  contractSettings(@CurrentTenant() tenant: TenantContext) {
    return this.settings.get(tenant.organizationId);
  }

  @Mutation('updateContractSettings')
  @RequireAccess('contratos')
  @RequirePermission(PERMISSIONS.CONTRACT_SETTINGS)
  async updateContractSettings(
    @CurrentTenant() tenant: TenantContext,
    @Args('input') input: UpdateContractSettingsInput,
  ) {
    const result = await this.settings.update(tenant.organizationId, tenant.memberId, input);
    // Token novo: tenta cadastrar o aviso na conta ZapSign para a usuária não ter que
    // fazer isso no painel deles. Falhar aqui não invalida o salvamento acima.
    if (result.settings && input.zapsign?.apiToken) {
      const synced = await this.settings.syncWebhook(tenant.organizationId, tenant.memberId);
      if (synced) return { settings: synced, errors: result.errors };
    }
    return result;
  }
}
