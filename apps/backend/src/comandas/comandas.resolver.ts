import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
  CurrentTenant,
  TenantContext,
} from '../authz/decorators/current-tenant.decorator';
import { RequireAccess } from '../authz/decorators/require-access.decorator';
import { RequirePermission } from '../authz/decorators/require-permission.decorator';
import { PERMISSIONS } from '../authz/permissions.catalog';
import { ComandasService } from './comandas.service';

@Resolver()
export class ComandasResolver {
  constructor(private readonly comandas: ComandasService) {}

  @Query('comanda')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_READ)
  get(@CurrentTenant() tenant: TenantContext, @Args('id') id: string) {
    return this.comandas.get(tenant.organizationId, tenant, id);
  }

  @Query('comandas')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_READ)
  list(
    @CurrentTenant() tenant: TenantContext,
    @Args('from') from: string,
    @Args('to') to: string,
    @Args('status') status?: string,
    @Args('clientId') clientId?: string,
  ) {
    return this.comandas.list(tenant.organizationId, tenant, {
      from,
      to,
      status,
      clientId,
    });
  }

  @Mutation('openWalkInComanda')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_WRITE)
  openWalkIn(
    @CurrentTenant() tenant: TenantContext,
    @Args('input')
    input: {
      clientId?: string | null;
      newClient?: { fullName: string; phone?: string | null } | null;
    },
  ) {
    return this.comandas.openWalkIn(tenant.organizationId, tenant.memberId, input);
  }

  @Mutation('addComandaItem')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_WRITE)
  addItem(
    @CurrentTenant() tenant: TenantContext,
    @Args('input')
    input: {
      comandaId: string;
      kind: string;
      serviceId?: string | null;
      serviceVariantId?: string | null;
      productId?: string | null;
      professionalId: string;
      quantity: number;
    },
  ) {
    return this.comandas.addItem(tenant.organizationId, tenant.memberId, input);
  }

  @Mutation('removeComandaItem')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_WRITE)
  removeItem(
    @CurrentTenant() tenant: TenantContext,
    @Args('comandaId') comandaId: string,
    @Args('itemId') itemId: string,
  ) {
    return this.comandas.removeItem(tenant.organizationId, comandaId, itemId);
  }

  @Mutation('linkComandaItemToContract')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_WRITE)
  linkItemToContract(
    @CurrentTenant() tenant: TenantContext,
    @Args('comandaId') comandaId: string,
    @Args('itemId') itemId: string,
  ) {
    return this.comandas.linkItemToContract(tenant.organizationId, comandaId, itemId);
  }

  @Mutation('addComandaPackage')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_WRITE)
  addPackage(
    @CurrentTenant() tenant: TenantContext,
    @Args('input')
    input: {
      comandaId: string;
      packageId: string;
      assignments: {
        serviceId: string;
        professionalId: string;
        serviceVariantId?: string | null;
      }[];
    },
  ) {
    return this.comandas.addPackage(tenant.organizationId, tenant.memberId, input);
  }

  @Mutation('addComandaPayment')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_WRITE)
  addPayment(
    @CurrentTenant() tenant: TenantContext,
    @Args('input') input: { comandaId: string; method: string; amount: string },
  ) {
    return this.comandas.addPayment(tenant.organizationId, tenant.memberId, input);
  }

  @Mutation('removeComandaPayment')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_WRITE)
  removePayment(
    @CurrentTenant() tenant: TenantContext,
    @Args('comandaId') comandaId: string,
    @Args('paymentId') paymentId: string,
  ) {
    return this.comandas.removePayment(
      tenant.organizationId,
      tenant.memberId,
      comandaId,
      paymentId,
    );
  }

  @Mutation('closeComanda')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_CLOSE)
  close(
    @CurrentTenant() tenant: TenantContext,
    @Args('id') id: string,
    @Args('closedOn') closedOn?: string | null,
  ) {
    return this.comandas.close(tenant.organizationId, tenant, id, closedOn);
  }

  @Mutation('reopenComanda')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_REOPEN)
  reopen(
    @CurrentTenant() tenant: TenantContext,
    @Args('input') input: { id: string; reason: string },
  ) {
    return this.comandas.reopen(tenant.organizationId, tenant, input);
  }

  // Quick 261217-exc: o porteiro é SÓ o item de ação, para que desligá-lo realmente barre
  // (com 'fin-comandas' junto, o item ligado por padrão deixaria passar — 261217-cct).
  @Mutation('deleteComanda')
  @RequireAccess('excluir-comanda')
  @RequirePermission(PERMISSIONS.COMANDA_DELETE)
  delete(
    @CurrentTenant() tenant: TenantContext,
    @Args('input') input: { id: string; reason: string },
  ) {
    return this.comandas.delete(tenant.organizationId, tenant, input);
  }

  @Mutation('setComandaDiscount')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_WRITE)
  setDiscount(
    @CurrentTenant() tenant: TenantContext,
    @Args('input') input: { comandaId: string; type: string; value: string; reason: string },
  ) {
    return this.comandas.setDiscount(tenant.organizationId, tenant, input);
  }

  @Mutation('removeComandaDiscount')
  @RequireAccess('fin-comandas')
  @RequirePermission(PERMISSIONS.COMANDA_WRITE)
  removeDiscount(
    @CurrentTenant() tenant: TenantContext,
    @Args('input') input: { comandaId: string; reason: string },
  ) {
    return this.comandas.removeDiscount(tenant.organizationId, tenant, input);
  }
}
