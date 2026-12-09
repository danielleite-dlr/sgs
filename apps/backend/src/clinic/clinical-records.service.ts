import { Injectable } from '@nestjs/common';
import { TenantContextService } from '../database/tenant-context.service';
import type { TenantPrismaClient } from '../database/types';

export interface UserError {
  code: string;
  message: string;
  field: string | null;
}

export interface ClinicalRecordInputDto {
  clientId: string;
  appointmentId?: string | null;
  professionalMemberId?: string | null;
  performedAt?: Date | string | null;
  procedureName: string;
  notes?: string | null;
}

const MAX_LIMIT = 200;

function err(code: string, message: string, field: string | null = null): UserError {
  return { code, message, field };
}

const NOT_FOUND = err('NOT_FOUND', 'Prontuário não encontrado.');

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(v: string | null | undefined): v is string {
  return typeof v === 'string' && UUID_RE.test(v);
}

function clampLimit(limit?: number | null): number {
  if (limit == null || !Number.isFinite(limit) || limit <= 0) return 50;
  return Math.min(Math.trunc(limit), MAX_LIMIT);
}

function clampOffset(offset?: number | null): number {
  if (offset == null || !Number.isFinite(offset) || offset <= 0) return 0;
  return Math.trunc(offset);
}

/**
 * Fase 14 — prontuário: registro de atendimento clínico da cliente.
 * Exclusão é lógica (deleted_at): histórico clínico não se apaga de verdade.
 */
@Injectable()
export class ClinicalRecordsService {
  constructor(private readonly tenant: TenantContextService) {}

  async list(
    orgId: string,
    args: { clientId?: string | null; limit?: number | null; offset?: number | null },
  ) {
    if (args.clientId != null && !isUuid(args.clientId)) return [];
    return this.tenant.runWithTenant(orgId, (tx) =>
      tx.clinicalRecord.findMany({
        where: {
          deletedAt: null,
          ...(args.clientId ? { clientId: args.clientId } : {}),
        },
        include: INCLUDE,
        orderBy: [{ performedAt: 'desc' }, { createdAt: 'desc' }],
        take: clampLimit(args.limit),
        skip: clampOffset(args.offset),
      }),
    );
  }

  async get(orgId: string, id: string) {
    if (!isUuid(id)) return null;
    return this.tenant.runWithTenant(orgId, (tx) =>
      tx.clinicalRecord.findFirst({
        where: { id, deletedAt: null },
        include: INCLUDE,
      }),
    );
  }

  async create(orgId: string, memberId: string | null, input: ClinicalRecordInputDto) {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const v = await validate(tx, input);
      if ('errors' in v) return { record: null, errors: v.errors };
      const record = await tx.clinicalRecord.create({
        data: {
          organizationId: orgId,
          clientId: input.clientId,
          appointmentId: v.appointmentId,
          professionalMemberId: v.professionalMemberId,
          performedAt: v.performedAt,
          procedureName: v.procedureName,
          notes: v.notes,
          createdBy: isUuid(memberId) ? memberId : null,
        },
        include: INCLUDE,
      });
      return { record, errors: [] as UserError[] };
    });
  }

  async update(orgId: string, id: string, input: ClinicalRecordInputDto) {
    if (!isUuid(id)) return { record: null, errors: [NOT_FOUND] };
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const existing = await tx.clinicalRecord.findFirst({
        where: { id, deletedAt: null },
      });
      if (!existing) return { record: null, errors: [NOT_FOUND] };
      const v = await validate(tx, input);
      if ('errors' in v) return { record: null, errors: v.errors };
      const record = await tx.clinicalRecord.update({
        where: { id },
        data: {
          clientId: input.clientId,
          appointmentId: v.appointmentId,
          professionalMemberId: v.professionalMemberId,
          performedAt: v.performedAt,
          procedureName: v.procedureName,
          notes: v.notes,
        },
        include: INCLUDE,
      });
      return { record, errors: [] as UserError[] };
    });
  }

  async remove(orgId: string, id: string) {
    if (!isUuid(id)) return { record: null, errors: [NOT_FOUND] };
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const existing = await tx.clinicalRecord.findFirst({
        where: { id, deletedAt: null },
      });
      if (!existing) return { record: null, errors: [NOT_FOUND] };
      const record = await tx.clinicalRecord.update({
        where: { id },
        data: { deletedAt: new Date() },
        include: INCLUDE,
      });
      return { record, errors: [] as UserError[] };
    });
  }
}

const INCLUDE = {
  client: { select: { fullName: true } },
  professional: { select: { displayName: true } },
} as const;

type Validated = {
  procedureName: string;
  notes: string | null;
  performedAt: Date;
  appointmentId: string | null;
  professionalMemberId: string | null;
};

async function validate(
  tx: TenantPrismaClient,
  input: ClinicalRecordInputDto,
): Promise<Validated | { errors: UserError[] }> {
  const procedureName = (input.procedureName ?? '').trim();
  if (procedureName.length < 2 || procedureName.length > 160) {
    return {
      errors: [
        err(
          'INVALID_PROCEDURE',
          'Informe o procedimento (2 a 160 caracteres).',
          'procedureName',
        ),
      ],
    };
  }
  const notes = (input.notes ?? '').trim();
  if (notes.length > 10000) {
    return {
      errors: [
        err('NOTES_TOO_LONG', 'A evolução passa de 10.000 caracteres.', 'notes'),
      ],
    };
  }
  if (!isUuid(input.clientId)) {
    return {
      errors: [err('INVALID_CLIENT', 'Selecione a cliente.', 'clientId')],
    };
  }
  const performedAt =
    input.performedAt == null ? new Date() : new Date(input.performedAt);
  if (Number.isNaN(performedAt.getTime())) {
    return {
      errors: [err('INVALID_DATE', 'Informe uma data válida.', 'performedAt')],
    };
  }

  // RLS já limita ao tenant; a checagem existe para devolver erro de campo
  // em vez de estourar FK.
  const client = await tx.client.findFirst({
    where: { id: input.clientId, deletedAt: null },
    select: { id: true },
  });
  if (!client) {
    return {
      errors: [err('CLIENT_NOT_FOUND', 'Cliente não encontrada.', 'clientId')],
    };
  }

  let appointmentId: string | null = null;
  if (isUuid(input.appointmentId)) {
    const appointment = await tx.appointment.findFirst({
      where: { id: input.appointmentId, clientId: input.clientId },
      select: { id: true },
    });
    if (!appointment) {
      return {
        errors: [
          err(
            'APPOINTMENT_NOT_FOUND',
            'Agendamento não encontrado para esta cliente.',
            'appointmentId',
          ),
        ],
      };
    }
    appointmentId = appointment.id;
  }

  let professionalMemberId: string | null = null;
  if (isUuid(input.professionalMemberId)) {
    const member = await tx.member.findFirst({
      where: { id: input.professionalMemberId },
      select: { id: true },
    });
    if (!member) {
      return {
        errors: [
          err(
            'PROFESSIONAL_NOT_FOUND',
            'Profissional não encontrada.',
            'professionalMemberId',
          ),
        ],
      };
    }
    professionalMemberId = member.id;
  }

  return {
    procedureName,
    notes: notes.length > 0 ? notes : null,
    performedAt,
    appointmentId,
    professionalMemberId,
  };
}
