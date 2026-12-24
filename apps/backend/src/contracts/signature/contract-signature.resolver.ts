import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
  CurrentTenant,
  TenantContext,
} from '../../authz/decorators/current-tenant.decorator';
import { RequireAccess } from '../../authz/decorators/require-access.decorator';
import { RequirePermission } from '../../authz/decorators/require-permission.decorator';
import { PERMISSIONS } from '../../authz/permissions.catalog';
import { ContractSignatureService } from './contract-signature.service';

@Resolver()
export class ContractSignatureResolver {
  constructor(private readonly signature: ContractSignatureService) {}

  @Query('contractSignature')
  @RequireAccess('NOIVAS_CONTRATOS')
  @RequirePermission(PERMISSIONS.CONTRACT_READ)
  contractSignature(
    @CurrentTenant() tenant: TenantContext,
    @Args('contractId') contractId: string,
  ) {
    return this.signature.latest(tenant.organizationId, contractId);
  }

  /** A via assinada pelas duas partes, para a tela do contrato oferecer o download. */
  @Query('contractSignedDocument')
  @RequireAccess('NOIVAS_CONTRATOS')
  @RequirePermission(PERMISSIONS.CONTRACT_READ)
  contractSignedDocument(
    @CurrentTenant() tenant: TenantContext,
    @Args('contractId') contractId: string,
  ) {
    return this.signature.signedDocument(tenant.organizationId, contractId);
  }

  // Cada envio pode custar um documento no plano da conta: é escrita de contrato.
  @Mutation('generateContractSignatureLink')
  @RequireAccess('NOIVAS_CONTRATOS')
  @RequirePermission(PERMISSIONS.CONTRACT_WRITE)
  generateContractSignatureLink(
    @CurrentTenant() tenant: TenantContext,
    @Args('contractId') contractId: string,
  ) {
    return this.signature.generate(tenant.organizationId, tenant.memberId, contractId);
  }
}
