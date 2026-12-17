import { Args, Mutation, Query, Resolver } from "@nestjs/graphql";
import {
  CurrentTenant,
  TenantContext,
} from "../authz/decorators/current-tenant.decorator";
import { RequireAccess } from "../authz/decorators/require-access.decorator";
import { RequirePermission } from "../authz/decorators/require-permission.decorator";
import { PERMISSIONS } from "../authz/permissions.catalog";
import {
  AppointmentsService,
  CreateAppointmentInput,
} from "./appointments.service";
import type { CreateVisitInput } from "./visits";
import {
  CreateTimeBlockInput,
  TimeBlocksService,
} from "./time-blocks.service";

/**
 * Quem tem papel PROFESSIONAL só enxerga os atendimentos em que é o
 * responsável: o filtro vindo do cliente é ignorado e substituído pelo próprio
 * member. ADMIN, MANAGER e ATTENDANT (recepção) veem a agenda inteira.
 */
export function scopeProfessionalFilter(
  tenant: Pick<TenantContext, "roleName" | "memberId">,
  requested?: string,
): string | undefined {
  return tenant.roleName === "PROFESSIONAL" ? tenant.memberId : requested;
}

@Resolver()
export class AppointmentsResolver {
  constructor(
    private readonly appointments: AppointmentsService,
    private readonly timeBlocks: TimeBlocksService,
  ) {}

  @Query("appointments")
  @RequireAccess('agenda')
  @RequirePermission(PERMISSIONS.APPOINTMENT_READ)
  list(
    @CurrentTenant() tenant: TenantContext,
    @Args("startsAt") startsAt: Date,
    @Args("endsAt") endsAt: Date,
    @Args("professionalId") professionalId?: string,
  ) {
    return this.appointments.list(tenant.organizationId, {
      startsAt,
      endsAt,
      professionalId: scopeProfessionalFilter(tenant, professionalId),
    });
  }

  @Mutation("createAppointment")
  @RequireAccess('agenda')
  @RequirePermission(PERMISSIONS.APPOINTMENT_WRITE)
  create(
    @CurrentTenant() tenant: TenantContext,
    @Args("input") input: CreateAppointmentInput,
  ) {
    return this.appointments.create(
      tenant.organizationId,
      tenant.memberId,
      input,
    );
  }

  @Mutation("createVisit")
  @RequireAccess('agenda')
  @RequirePermission(PERMISSIONS.APPOINTMENT_WRITE)
  createVisit(
    @CurrentTenant() tenant: TenantContext,
    @Args("input") input: CreateVisitInput,
  ) {
    return this.appointments.createVisit(
      tenant.organizationId,
      tenant.memberId,
      input,
    );
  }

  @Mutation("moveAppointment")
  @RequireAccess('agenda')
  @RequirePermission(PERMISSIONS.APPOINTMENT_WRITE)
  move(
    @CurrentTenant() tenant: TenantContext,
    @Args("input")
    input: { id: string; professionalId: string; startsAt: Date },
  ) {
    return this.appointments.move(tenant.organizationId, tenant.memberId, input);
  }

  @Mutation("updateAppointmentDuration")
  @RequireAccess('agenda')
  @RequirePermission(PERMISSIONS.APPOINTMENT_WRITE)
  updateDuration(
    @CurrentTenant() tenant: TenantContext,
    @Args("input")
    input: { id: string; durationMinutes: number },
  ) {
    return this.appointments.updateDuration(
      tenant.organizationId,
      tenant.memberId,
      input,
    );
  }

  @Mutation("changeAppointmentDate")
  @RequireAccess('agenda')
  @RequirePermission(PERMISSIONS.APPOINTMENT_WRITE)
  changeDate(
    @CurrentTenant() tenant: TenantContext,
    @Args("input")
    input: { id: string; date: string; wholeVisit?: boolean | null },
  ) {
    return this.appointments.changeDate(
      tenant.organizationId,
      tenant.memberId,
      input,
    );
  }

  @Mutation("updateAppointmentStatus")
  @RequireAccess('agenda')
  @RequirePermission(PERMISSIONS.APPOINTMENT_WRITE)
  updateStatus(
    @CurrentTenant() tenant: TenantContext,
    @Args("input") input: { id: string; status: string },
  ) {
    return this.appointments.updateStatus(tenant.organizationId, input);
  }

  @Mutation("cancelAppointment")
  @RequireAccess('agenda')
  @RequirePermission(PERMISSIONS.APPOINTMENT_WRITE)
  cancel(
    @CurrentTenant() tenant: TenantContext,
    @Args("input")
    input: { id: string; reason: string; reasonTag?: string | null },
  ) {
    return this.appointments.cancel(tenant.organizationId, tenant.memberId, input);
  }

  @Query("timeBlocks")
  @RequireAccess('agenda')
  @RequirePermission(PERMISSIONS.APPOINTMENT_READ)
  listTimeBlocks(
    @CurrentTenant() tenant: TenantContext,
    @Args("startsAt") startsAt: Date,
    @Args("endsAt") endsAt: Date,
    @Args("professionalId") professionalId?: string,
  ) {
    return this.timeBlocks.list(tenant.organizationId, {
      startsAt,
      endsAt,
      professionalId: scopeProfessionalFilter(tenant, professionalId),
    });
  }

  @Mutation("createTimeBlock")
  @RequireAccess('agenda')
  @RequirePermission(PERMISSIONS.APPOINTMENT_WRITE)
  createTimeBlock(
    @CurrentTenant() tenant: TenantContext,
    @Args("input") input: CreateTimeBlockInput,
  ) {
    return this.timeBlocks.create(tenant.organizationId, tenant.memberId, input);
  }

  @Mutation("deleteTimeBlock")
  @RequireAccess('agenda')
  @RequirePermission(PERMISSIONS.APPOINTMENT_WRITE)
  deleteTimeBlock(
    @CurrentTenant() tenant: TenantContext,
    @Args("id") id: string,
  ) {
    return this.timeBlocks.delete(tenant.organizationId, id);
  }
}
