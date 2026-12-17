import { Injectable } from "@nestjs/common";
import { fromCents, toCents } from "../common/money";
import { TenantContextService } from "../database/tenant-context.service";
import {
  SETTABLE_STATUSES,
  canCompleteWithoutComanda,
  canTransition,
} from "./appointment-status";
import {
  AGENDA_MODULE_MESSAGES,
  maskAppointmentForModules,
} from "./appointment-modules";
import { loadEnabledModulesTx } from "../authz/modules/module-load";
import type { ModuleId } from "../authz/modules/module-catalog";
import {
  SCHEDULE_TX_OPTIONS,
  SchedulingError,
  mapSchedulingError,
} from "./scheduling-guard";
import { cancelAppointmentTx } from "./appointment-cancel";
import { recordAudit } from "../common/audit-log";
import { moveAppointmentTx } from "./appointment-move";
import { parseDurationMinutes } from "./appointment-duration";
import { sameLocalTimeOn } from "./appointment-date";
import { MOVABLE_STATUSES } from "./appointment-status";
import { localDate } from "../comandas/comanda-close-date";
import { rebindComandaForDayTx } from "../comandas/comanda-rebind";
import type { TimelineOverrideInput } from "../bridal/timeline/timeline-guard";
import { createVisitTx, type CreateVisitInput } from "./visits";
import { findBridalAutoLinkTx } from "../bridal/bridal-autolink";
import { rebuildTravelBlocksTx } from "../bridal/bridal-schedule";
import { PushEventsService } from "../push/push-events.service";
import { AccessService } from "../authz/access/access.service";
import {
  canGrantDiscount,
  DISCOUNT_FORBIDDEN_MESSAGE,
} from "../comandas/comanda-discount-tx";
import type { PushJob } from "../push/push.types";

export interface CreateAppointmentInput {
  professionalId: string;
  clientId: string;
  serviceId: string;
  startsAt: Date | string;
  endsAt: Date | string;
  notes?: string | null;
  timelineOverride?: TimelineOverrideInput | null;
}

export interface AppointmentUserError {
  code: string;
  message: string;
  field?: string | null;
}

type AppointmentPayload = {
  appointment: Record<string, unknown> | null;
  errors: AppointmentUserError[];
};

type VisitPayload = {
  appointments: Record<string, unknown>[];
  comandaId: string | null;
  errors: AppointmentUserError[];
};

export const CANCEL_REASON_TAGS = [
  "cliente_desmarcou",
  "profissional_doente",
  "no_show",
] as const;

const APPOINTMENT_INCLUDE = {
  professional: true,
  client: true,
  service: true,
  comanda: { select: { code: true, status: true } },
  // Noiva/debutante do atendimento (quick 261112-cko): a agenda filtra por grupo e mostra quem é a noiva.
  bridalGroup: {
    select: {
      id: true,
      name: true,
      eventKind: true,
      members: { select: { clientId: true, role: true } },
    },
  },
} as const;

type BridalGroupInclude = {
  name: string;
  eventKind: string;
  members?: { clientId: string; role: string }[];
} | null;

/** depositAmount sempre com 2 casas (Decimal do Prisma serializa sem zeros). */
export function serializeAppointment<
  T extends {
    depositAmount?: unknown;
    comanda?: { code: string; status: string } | null;
    clientId?: string;
    purpose?: string | null;
    bridalGroup?: BridalGroupInclude;
  },
>(
  row: T,
): T & {
  depositAmount: string;
  bridalGroupName: string | null;
  bridalEventKind: string | null;
  bridalRole: string | null;
  purpose: string | null;
} {
  const group = row.bridalGroup ?? null;
  return {
    ...row,
    bridalGroupName: group?.name ?? null,
    bridalEventKind: group?.eventKind ?? null,
    bridalRole:
      group?.members?.find((m) => m.clientId === row.clientId)?.role ?? null,
    purpose: row.purpose ?? null,
    comandaCode: row.comanda?.code ?? null,
    comandaStatus: row.comanda?.status ?? null,
    depositAmount: fromCents(
      toCents((row.depositAmount ?? 0) as string | number),
    ),
  };
}

/** Serializa e esconde o que é de módulo desligado (fase 13, D-03). */
const present = (
  row: { depositAmount?: unknown },
  modules: ReadonlySet<ModuleId>,
): Record<string, unknown> =>
  maskAppointmentForModules(
    serializeAppointment(row) as unknown as Record<string, unknown>,
    modules,
  );

const ok = (
  row: { depositAmount?: unknown },
  modules: ReadonlySet<ModuleId>,
): AppointmentPayload => ({
  appointment: present(row, modules),
  errors: [],
});

const fail = (e: unknown): AppointmentPayload => {
  const m = mapSchedulingError(e);
  if (m) return { appointment: null, errors: [m] };
  throw e;
};

/** Returns parsed dates only when they describe a non-empty valid interval. */
export function parseAppointmentInterval(
  startsAt: Date | string,
  endsAt: Date | string,
): { startsAt: Date; endsAt: Date } | null {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    end <= start
  ) {
    return null;
  }
  return { startsAt: start, endsAt: end };
}

/**
 * AppointmentsService — agenda concorrente por profissional.
 *
 * Toda escrita abre transação, trava (org compartilhado + profissional) antes
 * de ler conflitos e lança SchedulingError dentro da transação (ROLLBACK);
 * a tradução para payload acontece fora. A exclusion constraint é rede de
 * segurança (23P01 -> SLOT_TAKEN).
 */
@Injectable()
export class AppointmentsService {
  constructor(
    private readonly tenant: TenantContextService,
    private readonly push: PushEventsService,
    private readonly access: AccessService,
  ) {}

  async list(
    orgId: string,
    filters: {
      startsAt: Date | string;
      endsAt: Date | string;
      professionalId?: string;
    },
  ) {
    const interval = parseAppointmentInterval(filters.startsAt, filters.endsAt);
    if (!interval) return [];

    return this.tenant.runWithTenant(orgId, async (tx) => {
      const modules = await loadEnabledModulesTx(tx);
      const rows = await tx.appointment.findMany({
        where: {
          startsAt: { lt: interval.endsAt },
          endsAt: { gt: interval.startsAt },
          ...(filters.professionalId
            ? { professionalId: filters.professionalId }
            : {}),
        },
        orderBy: [{ startsAt: "asc" }, { createdAt: "asc" }],
        include: APPOINTMENT_INCLUDE,
      });
      return rows.map((r) => present(r, modules));
    });
  }

  async create(
    orgId: string,
    memberId: string,
    input: CreateAppointmentInput,
  ): Promise<AppointmentPayload> {
    const r = await this.createVisit(orgId, memberId, {
      clientId: input.clientId,
      notes: input.notes ?? null,
      timelineOverride: input.timelineOverride ?? null,
      items: [
        {
          serviceId: input.serviceId,
          professionalId: input.professionalId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
        },
      ],
    });
    return {
      appointment: (r.appointments[0] as Record<string, unknown>) ?? null,
      errors: r.errors,
    };
  }

  /** Visita: N agendamentos + comanda + sinal opcional, tudo atômico (D-05). */
  async createVisit(
    orgId: string,
    memberId: string,
    input: CreateVisitInput,
  ): Promise<VisitPayload> {
    // D-03: só quem tem "Conceder desconto" (item ligado + permissão) pode dar desconto.
    if (
      input.discount &&
      !canGrantDiscount(await this.access.load(orgId, memberId))
    ) {
      return {
        appointments: [],
        comandaId: null,
        errors: [
          {
            code: "DISCOUNT_FORBIDDEN",
            message: DISCOUNT_FORBIDDEN_MESSAGE,
            field: "discount",
          },
        ],
      };
    }
    const result = await this.tenant
      .runWithTenant(
        orgId,
        async (tx) => {
          const modules = await loadEnabledModulesTx(tx);
          // Pessoa de grupo agendada pela agenda no dia do evento entra no grupo (261124-mkp).
          // Fase 13: sem Eventos e noivas não há auto-vínculo.
          const first = input.items?.[0];
          const autoLink =
            modules.has("eventos") && !input.bridal && !input.packageId && first
              ? await findBridalAutoLinkTx(
                  tx,
                  input.clientId,
                  new Date(first.startsAt),
                )
              : null;
          const r = await createVisitTx(
            tx,
            orgId,
            memberId,
            autoLink ? { ...input, bridal: autoLink } : input,
            modules,
          );
          if (autoLink)
            await rebuildTravelBlocksTx(tx, orgId, memberId, autoLink.groupId);
          const rows = await tx.appointment.findMany({
            where: { id: { in: r.appointmentIds } },
            include: APPOINTMENT_INCLUDE,
            orderBy: [{ startsAt: "asc" }, { createdAt: "asc" }],
          });
          // Auditoria (quick 261209-log): uma linha por atendimento criado.
          for (const row of rows) {
            await recordAudit(tx, {
              orgId,
              actorMemberId: memberId,
              action: "appointment.create",
              entityType: "appointment",
              entityId: row.id,
              metadata: {
                clientId: row.clientId,
                professionalId: row.professionalId,
                serviceId: row.serviceId,
                startsAt: row.startsAt.toISOString(),
                endsAt: row.endsAt.toISOString(),
                comandaId: r.comandaId ?? null,
              },
            });
          }
          return {
            appointments: rows.map((row) => present(row, modules)),
            comandaId: r.comandaId,
            errors: [] as AppointmentUserError[],
          };
        },
        SCHEDULE_TX_OPTIONS,
      )
      .catch((e: unknown): VisitPayload => {
        const m = mapSchedulingError(e);
        if (m) return { appointments: [], comandaId: null, errors: [m] };
        throw e;
      });
    if (result.errors.length === 0 && result.appointments.length > 0) {
      this.notify({
        kind: "appointment.created",
        orgId,
        actorMemberId: memberId,
        appointmentIds: result.appointments.map((a) => String(a.id)),
      });
    }
    return result;
  }

  async move(
    orgId: string,
    memberId: string,
    input: {
      id: string;
      professionalId: string;
      startsAt: Date | string;
      timelineOverride?: TimelineOverrideInput | null;
    },
  ): Promise<AppointmentPayload> {
    const newStart = new Date(input.startsAt);
    if (Number.isNaN(newStart.getTime())) {
      return {
        appointment: null,
        errors: [
          {
            code: "INVALID_INTERVAL",
            message: "Horário inválido.",
            field: "startsAt",
          },
        ],
      };
    }

    return this.tenant
      .runWithTenant(
        orgId,
        async (tx) => {
          const modules = await loadEnabledModulesTx(tx);
          const { id, before, after } = await moveAppointmentTx(
            tx,
            orgId,
            memberId,
            {
              id: input.id,
              professionalId: input.professionalId,
              startsAt: newStart,
              timelineOverride: input.timelineOverride ?? null,
            },
          );
          await recordAudit(tx, {
            orgId,
            actorMemberId: memberId,
            action: "appointment.move",
            entityType: "appointment",
            entityId: id,
            metadata: {
              de: {
                professionalId: before.professionalId,
                startsAt: before.startsAt.toISOString(),
              },
              para: {
                professionalId: after.professionalId,
                startsAt: after.startsAt.toISOString(),
              },
            },
          });
          const updated = await tx.appointment.findFirst({
            where: { id },
            include: APPOINTMENT_INCLUDE,
          });
          if (!updated) throw notFound();
          return ok(updated, modules);
        },
        SCHEDULE_TX_OPTIONS,
      )
      .catch(fail);
  }

  /**
   * Quick 261217-dat: muda o DIA do atendimento, mantendo hora e profissional. Passa
   * pelo mesmo `moveAppointmentTx` do arrasto, então herda slot livre, status movível,
   * cronograma da noiva e a trava por profissional.
   *
   * `wholeVisit` (padrão) leva junto os outros atendimentos movíveis da mesma comanda
   * naquele dia: é assim que a comanda viaja inteira, com o mesmo código. Sem ele, o
   * atendimento sai da comanda e entra na do dia de destino (`rebindComandaForDayTx`).
   */
  async changeDate(
    orgId: string,
    memberId: string,
    input: { id: string; date: string; wholeVisit?: boolean | null },
  ): Promise<AppointmentPayload> {
    return this.tenant
      .runWithTenant(
        orgId,
        async (tx) => {
          const modules = await loadEnabledModulesTx(tx);
          const org = await tx.organization.findUnique({
            where: { id: orgId },
            select: { timezone: true },
          });
          const tz = org?.timezone ?? "America/Sao_Paulo";
          const current = await tx.appointment.findFirst({
            where: { id: input.id },
          });
          if (!current) throw notFound();

          // Valida a data antes de qualquer escrita (lança INVALID_DATE).
          const newStart = sameLocalTimeOn(current.startsAt, input.date, tz);
          const fromDay = localDate(current.startsAt, tz);
          const toDay = localDate(newStart, tz);
          if (fromDay === toDay) {
            const same = await tx.appointment.findFirst({
              where: { id: current.id },
              include: APPOINTMENT_INCLUDE,
            });
            if (!same) throw notFound();
            return ok(same, modules);
          }

          const siblings =
            (input.wholeVisit ?? true) && current.comandaId
              ? await tx.appointment.findMany({
                  where: {
                    comandaId: current.comandaId,
                    id: { not: current.id },
                    status: { in: [...MOVABLE_STATUSES] },
                  },
                })
              : [];
          const moving = [
            current,
            ...siblings.filter((s) => localDate(s.startsAt, tz) === fromDay),
          ];
          const movingIds = moving.map((m) => m.id);

          for (const ap of moving) {
            const start = sameLocalTimeOn(ap.startsAt, input.date, tz);
            if (ap.comandaId) {
              await rebindComandaForDayTx(tx, {
                orgId,
                memberId,
                appointmentId: ap.id,
                clientId: ap.clientId,
                comandaId: ap.comandaId,
                newStart: start,
                movingIds,
              });
            }
            const { id, before, after } = await moveAppointmentTx(
              tx,
              orgId,
              memberId,
              { id: ap.id, startsAt: start },
            );
            await recordAudit(tx, {
              orgId,
              actorMemberId: memberId,
              action: "appointment.date",
              entityType: "appointment",
              entityId: id,
              metadata: {
                de: before.startsAt.toISOString(),
                para: after.startsAt.toISOString(),
                junto: movingIds.length > 1,
              },
            });
          }

          const updated = await tx.appointment.findFirst({
            where: { id: current.id },
            include: APPOINTMENT_INCLUDE,
          });
          if (!updated) throw notFound();
          return ok(updated, modules);
        },
        SCHEDULE_TX_OPTIONS,
      )
      .catch(fail);
  }

  /**
   * Quick 261209-dur: encurta ou estica o atendimento sem mexer no início. Passa pelo
   * mesmo caminho do arrasto, então herda slot livre, status movível e cronograma.
   */
  async updateDuration(
    orgId: string,
    memberId: string,
    input: {
      id: string;
      durationMinutes: number;
      timelineOverride?: TimelineOverrideInput | null;
    },
  ): Promise<AppointmentPayload> {
    let durationMinutes: number;
    try {
      durationMinutes = parseDurationMinutes(input.durationMinutes);
    } catch (err) {
      return fail(err);
    }

    return this.tenant
      .runWithTenant(
        orgId,
        async (tx) => {
          const modules = await loadEnabledModulesTx(tx);
          const { id, before } = await moveAppointmentTx(tx, orgId, memberId, {
            id: input.id,
            durationMinutes,
            timelineOverride: input.timelineOverride ?? null,
          });
          await recordAudit(tx, {
            orgId,
            actorMemberId: memberId,
            action: "appointment.duration",
            entityType: "appointment",
            entityId: id,
            metadata: {
              deMinutos: Math.round(
                (before.endsAt.getTime() - before.startsAt.getTime()) / 60000,
              ),
              paraMinutos: durationMinutes,
            },
          });
          const updated = await tx.appointment.findFirst({
            where: { id },
            include: APPOINTMENT_INCLUDE,
          });
          if (!updated) throw notFound();
          return ok(updated, modules);
        },
        SCHEDULE_TX_OPTIONS,
      )
      .catch(fail);
  }

  async updateStatus(
    orgId: string,
    input: { id: string; status: string },
  ): Promise<AppointmentPayload> {
    return this.tenant
      .runWithTenant(orgId, async (tx) => {
        await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${input.id}::uuid FOR UPDATE`;
        const current = await tx.appointment.findFirst({
          where: { id: input.id },
        });
        if (!current) throw notFound();
        const modules = await loadEnabledModulesTx(tx);
        if (input.status === "completed") {
          // Fase 13 (D-20): com Comanda e caixa, concluir é pelo fechamento da comanda;
          // sem o módulo, a agenda conclui direto (só status, sem dinheiro).
          if (modules.has("comanda")) {
            throw new SchedulingError(
              "INVALID_STATUS_TRANSITION",
              AGENDA_MODULE_MESSAGES.completeWithComanda,
              "status",
            );
          }
          if (!canCompleteWithoutComanda(current.status)) {
            throw new SchedulingError(
              "INVALID_STATUS_TRANSITION",
              "Mudança de status não permitida.",
              "status",
            );
          }
        } else if (
          !isIn(SETTABLE_STATUSES, input.status) ||
          !canTransition(current.status, input.status)
        ) {
          throw new SchedulingError(
            "INVALID_STATUS_TRANSITION",
            "Mudança de status não permitida.",
            "status",
          );
        }
        const updated = await tx.appointment.update({
          where: { id: current.id },
          data: { status: input.status },
          include: APPOINTMENT_INCLUDE,
        });
        return ok(updated, modules);
      })
      .catch(fail);
  }

  async cancel(
    orgId: string,
    memberId: string,
    input: { id: string; reason: string; reasonTag?: string | null },
  ): Promise<AppointmentPayload> {
    const reason = (input.reason ?? "").trim();
    if (reason.length < 3) {
      return {
        appointment: null,
        errors: [
          {
            code: "REASON_REQUIRED",
            message: "Informe o motivo do cancelamento.",
            field: "reason",
          },
        ],
      };
    }
    const tag = input.reasonTag ?? null;
    if (tag !== null && !isIn(CANCEL_REASON_TAGS, tag)) {
      return {
        appointment: null,
        errors: [
          {
            code: "INVALID_REASON_TAG",
            message: "Motivo padrão inválido.",
            field: "reasonTag",
          },
        ],
      };
    }

    const result = await this.tenant
      .runWithTenant(orgId, async (tx) => {
        const modules = await loadEnabledModulesTx(tx);
        await cancelAppointmentTx(tx, {
          appointmentId: input.id,
          memberId,
          reason,
          reasonTag: tag,
        });
        await recordAudit(tx, {
          orgId,
          actorMemberId: memberId,
          action: "appointment.cancel",
          entityType: "appointment",
          entityId: input.id,
          reason,
          metadata: { reasonTag: tag ?? null },
        });
        const updated = await tx.appointment.findFirst({
          where: { id: input.id },
          include: APPOINTMENT_INCLUDE,
        });
        if (!updated) throw notFound();
        return ok(updated, modules);
      })
      .catch(fail);
    if (result.errors.length === 0 && result.appointment && tag !== "no_show") {
      this.notify({
        kind: "appointment.cancelled",
        orgId,
        actorMemberId: memberId,
        appointmentIds: [input.id],
      });
    }
    return result;
  }

  /** Push sai depois do commit e nunca derruba a agenda (fase 7). */
  private notify(job: PushJob): void {
    try {
      this.push.enqueue(job);
    } catch {
      // PushEventsService já não lança; isto é só cinto de segurança.
    }
  }
}

const notFound = () =>
  new SchedulingError("NOT_FOUND", "Agendamento não encontrado.", "id");

function isIn<T extends string>(list: readonly T[], v: string): v is T {
  return (list as readonly string[]).includes(v);
}
