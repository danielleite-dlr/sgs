import { Injectable } from '@nestjs/common';
import { TenantContextService } from '../database/tenant-context.service';
import type { TenantPrismaClient } from '../database/types';
import {
  encodeAnswer,
  isQuestionKind,
  type QuestionKind,
} from './anamnesis-value';
import type { UserError } from './clinical-records.service';

export interface AnamnesisAnswerInputDto {
  questionId: string;
  textValue?: string | null;
  booleanValue?: boolean | null;
  numberValue?: number | null;
  dateValue?: string | null;
  optionValues?: string[] | null;
}

export interface AnamnesisResponseInputDto {
  formId: string;
  clientId: string;
  clinicalRecordId?: string | null;
  filledAt?: Date | string | null;
  answers: AnamnesisAnswerInputDto[];
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(v: string | null | undefined): v is string {
  return typeof v === 'string' && UUID_RE.test(v);
}

function err(code: string, message: string, field: string | null = null): UserError {
  return { code, message, field };
}

const NOT_FOUND = err('NOT_FOUND', 'Ficha de anamnese não encontrada.');
const MAX_LIMIT = 200;

const INCLUDE = {
  client: { select: { fullName: true } },
  filledBy: { select: { displayName: true } },
  answers: { orderBy: { position: 'asc' } },
} as const;

function clampLimit(limit?: number | null): number {
  if (limit == null || !Number.isFinite(limit) || limit <= 0) return 50;
  return Math.min(Math.trunc(limit), MAX_LIMIT);
}

function clampOffset(offset?: number | null): number {
  if (offset == null || !Number.isFinite(offset) || offset <= 0) return 0;
  return Math.trunc(offset);
}

/**
 * Fase 14 — fichas de anamnese preenchidas.
 *
 * Cada resposta guarda o enunciado e o tipo da pergunta no momento do
 * preenchimento: mudar o modelo depois não reescreve a ficha da cliente.
 */
@Injectable()
export class AnamnesisResponsesService {
  constructor(private readonly tenant: TenantContextService) {}

  async list(
    orgId: string,
    args: {
      clientId?: string | null;
      formId?: string | null;
      limit?: number | null;
      offset?: number | null;
    },
  ) {
    if (args.clientId != null && !isUuid(args.clientId)) return [];
    if (args.formId != null && !isUuid(args.formId)) return [];
    return this.tenant.runWithTenant(orgId, (tx) =>
      tx.anamnesisResponse.findMany({
        where: {
          ...(args.clientId ? { clientId: args.clientId } : {}),
          ...(args.formId ? { formId: args.formId } : {}),
        },
        include: INCLUDE,
        orderBy: [{ filledAt: 'desc' }, { createdAt: 'desc' }],
        take: clampLimit(args.limit),
        skip: clampOffset(args.offset),
      }),
    );
  }

  async get(orgId: string, id: string) {
    if (!isUuid(id)) return null;
    return this.tenant.runWithTenant(orgId, (tx) =>
      tx.anamnesisResponse.findFirst({ where: { id }, include: INCLUDE }),
    );
  }

  async listByRecordIds(orgId: string, recordIds: readonly string[]) {
    const ids = recordIds.filter(isUuid);
    if (ids.length === 0) return [];
    return this.tenant.runWithTenant(orgId, (tx) =>
      tx.anamnesisResponse.findMany({
        where: { clinicalRecordId: { in: [...ids] } },
        include: INCLUDE,
        orderBy: [{ filledAt: 'desc' }],
      }),
    );
  }

  async create(
    orgId: string,
    memberId: string | null,
    input: AnamnesisResponseInputDto,
  ) {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const v = await validate(tx, input);
      if ('errors' in v) return { response: null, errors: v.errors };
      const response = await tx.anamnesisResponse.create({
        data: {
          organizationId: orgId,
          formId: v.formId,
          clientId: v.clientId,
          clinicalRecordId: v.clinicalRecordId,
          filledByMemberId: isUuid(memberId) ? memberId : null,
          formNameSnapshot: v.formName,
          filledAt: v.filledAt,
          answers: {
            create: v.answers.map((a) => ({
              organizationId: orgId,
              questionId: a.questionId,
              labelSnapshot: a.label,
              kindSnapshot: a.kind,
              position: a.position,
              value: a.value as never,
            })),
          },
        },
        include: INCLUDE,
      });
      return { response, errors: [] as UserError[] };
    });
  }

  async update(orgId: string, id: string, input: AnamnesisResponseInputDto) {
    if (!isUuid(id)) return { response: null, errors: [NOT_FOUND] };
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const existing = await tx.anamnesisResponse.findFirst({
        where: { id },
        select: { id: true },
      });
      if (!existing) return { response: null, errors: [NOT_FOUND] };
      const v = await validate(tx, input);
      if ('errors' in v) return { response: null, errors: v.errors };

      await tx.anamnesisAnswer.deleteMany({ where: { responseId: id } });
      await tx.anamnesisAnswer.createMany({
        data: v.answers.map((a) => ({
          organizationId: orgId,
          responseId: id,
          questionId: a.questionId,
          labelSnapshot: a.label,
          kindSnapshot: a.kind,
          position: a.position,
          value: a.value as never,
        })),
      });
      const response = await tx.anamnesisResponse.update({
        where: { id },
        data: {
          formId: v.formId,
          clientId: v.clientId,
          clinicalRecordId: v.clinicalRecordId,
          formNameSnapshot: v.formName,
          filledAt: v.filledAt,
        },
        include: INCLUDE,
      });
      return { response, errors: [] as UserError[] };
    });
  }

  async remove(orgId: string, id: string) {
    if (!isUuid(id)) return { response: null, errors: [NOT_FOUND] };
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const existing = await tx.anamnesisResponse.findFirst({
        where: { id },
        include: INCLUDE,
      });
      if (!existing) return { response: null, errors: [NOT_FOUND] };
      await tx.anamnesisResponse.delete({ where: { id } });
      return { response: existing, errors: [] as UserError[] };
    });
  }
}

type ValidAnswer = {
  questionId: string;
  label: string;
  kind: QuestionKind;
  position: number;
  value: unknown;
};

type ValidResponse = {
  formId: string;
  formName: string;
  clientId: string;
  clinicalRecordId: string | null;
  filledAt: Date;
  answers: ValidAnswer[];
};

async function validate(
  tx: TenantPrismaClient,
  input: AnamnesisResponseInputDto,
): Promise<ValidResponse | { errors: UserError[] }> {
  if (!isUuid(input.formId)) {
    return { errors: [err('INVALID_FORM', 'Selecione o modelo.', 'formId')] };
  }
  if (!isUuid(input.clientId)) {
    return { errors: [err('INVALID_CLIENT', 'Selecione a cliente.', 'clientId')] };
  }
  const filledAt = input.filledAt == null ? new Date() : new Date(input.filledAt);
  if (Number.isNaN(filledAt.getTime())) {
    return { errors: [err('INVALID_DATE', 'Informe uma data válida.', 'filledAt')] };
  }

  const form = await tx.anamnesisForm.findFirst({
    where: { id: input.formId, deletedAt: null },
    include: { questions: { orderBy: { position: 'asc' } } },
  });
  if (!form) {
    return {
      errors: [err('FORM_NOT_FOUND', 'Modelo de anamnese não encontrado.', 'formId')],
    };
  }
  const client = await tx.client.findFirst({
    where: { id: input.clientId, deletedAt: null },
    select: { id: true },
  });
  if (!client) {
    return { errors: [err('CLIENT_NOT_FOUND', 'Cliente não encontrada.', 'clientId')] };
  }

  let clinicalRecordId: string | null = null;
  if (isUuid(input.clinicalRecordId)) {
    const record = await tx.clinicalRecord.findFirst({
      where: {
        id: input.clinicalRecordId,
        clientId: input.clientId,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!record) {
      return {
        errors: [
          err(
            'RECORD_NOT_FOUND',
            'Prontuário não encontrado para esta cliente.',
            'clinicalRecordId',
          ),
        ],
      };
    }
    clinicalRecordId = record.id;
  }

  const byQuestion = new Map(input.answers?.map((a) => [a.questionId, a]) ?? []);
  const answers: ValidAnswer[] = [];
  for (const [i, q] of form.questions.entries()) {
    if (!isQuestionKind(q.kind)) continue; // modelo antigo com tipo desconhecido
    const given = byQuestion.get(q.id);
    const options = Array.isArray(q.options)
      ? (q.options as unknown[]).filter((o): o is string => typeof o === 'string')
      : [];
    const encoded = encodeAnswer(q.kind, given ?? {}, options);
    if (!encoded.ok) {
      return {
        errors: [err(encoded.code, `"${q.label}": ${encoded.message}`, `answers.${i}`)],
      };
    }
    if (q.required && encoded.empty) {
      return {
        errors: [
          err('ANSWER_REQUIRED', `Responda "${q.label}".`, `answers.${i}`),
        ],
      };
    }
    answers.push({
      questionId: q.id,
      label: q.label,
      kind: q.kind,
      position: q.position ?? i,
      value: encoded.value,
    });
  }

  return {
    formId: form.id,
    formName: form.name,
    clientId: client.id,
    clinicalRecordId,
    filledAt,
    answers,
  };
}
