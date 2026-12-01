import { Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentTenant, TenantContext } from '../../authz/decorators/current-tenant.decorator';
import { RequireAccess } from '../../authz/decorators/require-access.decorator';
import { RequirePermission } from '../../authz/decorators/require-permission.decorator';
import { PERMISSIONS } from '../../authz/permissions.catalog';
import { CommercialExtensionTokenService } from './extension-token.service';

/** Cada pessoa cuida só do próprio token (o membro vem do login). */
@Resolver()
export class CommercialExtensionResolver {
  constructor(private readonly tokens: CommercialExtensionTokenService) {}

  @Query('commercialExtensionToken')
  @RequireAccess('COMERCIAL_NEGOCIOS')
  @RequirePermission(PERMISSIONS.COMMERCIAL_READ)
  commercialExtensionToken(@CurrentTenant() tenant: TenantContext) {
    return this.tokens.status(tenant.organizationId, tenant.memberId);
  }

  @Mutation('generateCommercialExtensionToken')
  @RequireAccess('COMERCIAL_NEGOCIOS')
  @RequirePermission(PERMISSIONS.COMMERCIAL_READ)
  generateCommercialExtensionToken(@CurrentTenant() tenant: TenantContext) {
    return this.tokens.generate(tenant.organizationId, tenant.memberId);
  }

  @Mutation('revokeCommercialExtensionToken')
  @RequireAccess('COMERCIAL_NEGOCIOS')
  @RequirePermission(PERMISSIONS.COMMERCIAL_READ)
  revokeCommercialExtensionToken(@CurrentTenant() tenant: TenantContext) {
    return this.tokens.revoke(tenant.organizationId, tenant.memberId);
  }
}
