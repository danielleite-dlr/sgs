import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { scopeProfessionalFilter } from '../appointments/appointments.resolver';
import {
  CurrentTenant,
  TenantContext,
} from '../authz/decorators/current-tenant.decorator';
import { RequireAccess } from '../authz/decorators/require-access.decorator';
import { RequirePermission } from '../authz/decorators/require-permission.decorator';
import { PERMISSIONS } from '../authz/permissions.catalog';
import { ClientCreditService } from './client-credit.service';
import { FinancialService } from './financial.service';

/**
 * PROFESSIONAL vê só o que recebe (comissão): valor cobrado, base e regra
 * (percentual + comissão revelaria o cobrado) saem zerados. Schema continua
 * `String!`, então não há mudança de SDL.
 */
export function maskForProfessional<
  T extends {
    chargedAmount: string;
    baseAmount: string;
    ruleValue?: string | null;
    ruleSnapshot?: string;
  },
>(record: T): T {
  const masked = { ...record, chargedAmount: '0.00', baseAmount: '0.00' };
  if ('ruleValue' in record) masked.ruleValue = null;
  if ('ruleSnapshot' in record) masked.ruleSnapshot = '{}';
  return masked;
}

@Resolver()
export class FinancialResolver {
  constructor(
    private readonly financial: FinancialService,
    private readonly credit: ClientCreditService,
  ) {}

  @Query('financialSummary')
  @RequireAccess('fin-controle')
  @RequirePermission(PERMISSIONS.FINANCIAL_READ)
  summary(
    @CurrentTenant() tenant: TenantContext,
    @Args('from') from: string,
    @Args('to') to: string,
    @Args('granularity') granularity: string,
  ) {
    return this.financial.summary(tenant.organizationId, from, to, granularity);
  }

  @Query('cashMovements')
  @RequireAccess('fin-controle')
  @RequirePermission(PERMISSIONS.FINANCIAL_READ)
  cashMovements(
    @CurrentTenant() tenant: TenantContext,
    @Args('from') from: string,
    @Args('to') to: string,
  ) {
    return this.financial.cashMovements(tenant.organizationId, from, to);
  }

  @Query('commissionRecords')
  @RequireAccess('fin-comissoes')
  @RequirePermission(PERMISSIONS.COMMISSION_RECORD_READ)
  async commissionRecords(
    @CurrentTenant() tenant: TenantContext,
    @Args('from') from: string,
    @Args('to') to: string,
    @Args('memberId') memberId?: string,
  ) {
    const rows = await this.financial.commissionRecords(tenant.organizationId, {
      from,
      to,
      memberId: scopeProfessionalFilter(tenant, memberId),
    });
    return tenant.roleName === 'PROFESSIONAL' ? rows.map(maskForProfessional) : rows;
  }

  @Query('commissionTotals')
  @RequireAccess('fin-comissoes')
  @RequirePermission(PERMISSIONS.COMMISSION_RECORD_READ)
  commissionTotals(
    @CurrentTenant() tenant: TenantContext,
    @Args('from') from: string,
    @Args('to') to: string,
    @Args('memberId') memberId?: string,
  ) {
    return this.financial.commissionTotals(tenant.organizationId, {
      from,
      to,
      memberId: scopeProfessionalFilter(tenant, memberId),
    });
  }

  @Query('commissionPayments')
  @RequireAccess('fin-comissoes')
  @RequirePermission(PERMISSIONS.COMMISSION_RECORD_READ)
  commissionPayments(
    @CurrentTenant() tenant: TenantContext,
    @Args('from') from: string,
    @Args('to') to: string,
    @Args('memberId') memberId?: string,
  ) {
    return this.financial.commissionPayments(tenant.organizationId, {
      from,
      to,
      // a profissional só enxerga os próprios pagamentos
      memberId: scopeProfessionalFilter(tenant, memberId),
    });
  }

  @Mutation('recordCommissionPayment')
  @RequireAccess('fin-comissoes')
  @RequirePermission(PERMISSIONS.COMMISSION_PAYMENT_WRITE)
  recordCommissionPayment(
    @CurrentTenant() tenant: TenantContext,
    @Args('input')
    input: {
      memberId: string;
      amount: string;
      paidOn?: string | null;
      method: string;
      note?: string | null;
    },
  ) {
    return this.financial.recordCommissionPayment(
      tenant.organizationId,
      tenant.memberId,
      input,
    );
  }

  @Mutation('reverseCommissionPayment')
  @RequireAccess('fin-comissoes')
  @RequirePermission(PERMISSIONS.COMMISSION_PAYMENT_WRITE)
  reverseCommissionPayment(
    @CurrentTenant() tenant: TenantContext,
    @Args('input') input: { paymentId: string; note?: string | null },
  ) {
    return this.financial.reverseCommissionPayment(
      tenant.organizationId,
      tenant.memberId,
      input,
    );
  }

  @Query('clientCreditBalances')
  @RequireAccess('fin-credito')
  @RequirePermission(PERMISSIONS.CREDIT_READ)
  balances(@CurrentTenant() tenant: TenantContext) {
    return this.credit.balances(tenant.organizationId);
  }

  @Query('clientCreditMovements')
  @RequireAccess('fin-credito')
  @RequirePermission(PERMISSIONS.CREDIT_READ)
  movements(
    @CurrentTenant() tenant: TenantContext,
    @Args('clientId') clientId: string,
  ) {
    return this.credit.movements(tenant.organizationId, clientId);
  }

  @Mutation('adjustClientCredit')
  @RequireAccess('fin-credito')
  @RequirePermission(PERMISSIONS.CREDIT_ADJUST)
  adjust(
    @CurrentTenant() tenant: TenantContext,
    @Args('input') input: { clientId: string; amount: string; reason: string },
  ) {
    return this.credit.adjust(tenant.organizationId, tenant.memberId, input);
  }
}
