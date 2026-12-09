import { Injectable } from '@nestjs/common';
import { TenantContextService } from '../database/tenant-context.service';
import type { TenantPrismaClient } from '../database/types';
import { isChoiceKind, isQuestionKind, type QuestionKind } from './anamnesis-value';
import type { UserError } from './clinical-records.service';

export interface AnamnesisQuestionInputDto {
  id?: string | null;
  label: string;
  helpText?: string | null;
  kind: string;
  required?: boolean | null;
  options?: string[] | null;
}

export interface AnamnesisFormInputDto {
  name: string;
  description?: string | null;
  active?: boolean | null;
  questions: AnamnesisQuestionInputDto[];
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(v: string | null | undefined): v is string {
  return typeof v === 'string' && UUID_RE.test(v);
}

function err(code: string, message: string, field: string | null = null): UserError {
  return { code, message, field };
}

const NOT_FOUND = err('NOT_FOUND', 'Modelo de anamnese não encontrado.');

const INCLUDE = {
  questions: { orderBy: { position: 'asc' } },
  _count: { select: { responses: true } },
} as const;

/** Modelo inicial sugerido (a clínica edita à vontade depois). */
const SUGGESTED: { name: string; description: string; questions: AnamnesisQuestionInputDto[] } = {
  name: 'Anamnese estética',
  description: 'Modelo inicial sugerido. Edite as perguntas como a clínica precisar.',
  questions: [
    { label: 'Qual a sua principal queixa ou objetivo?', kind: 'long_text', required: true },
    { label: 'Tem alguma alergia?', kind: 'boolean', required: true },
    { label: 'Se sim, qual?', kind: 'text' },
    { label: 'Usa algum medicamento de uso contínuo?', kind: 'long_text' },
    {
      label: 'Possui alguma destas condições?',
      kind: 'multi_choice',
      options: [
        'Diabetes',
        'Hipertensão',
        'Problema cardíaco',
        'Problema de tireoide',
        'Epilepsia',
        'Câncer (atual ou anterior)',
        'Nenhuma',
      ],
    },
    { label: 'Está grávida ou amamentando?', kind: 'boolean', required: true },
    { label: 'Já fez algum procedimento estético antes?', kind: 'boolean' },
    { label: 'Quais procedimentos e quando?', kind: 'long_text' },
    { label: 'Faz uso de ácidos ou retinoides na pele?', kind: 'boolean' },
    { label: 'Tem o hábito de se expor ao sol?', kind: 'single_choice', options: ['Nunca', 'Às vezes', 'Com frequência'] },
    { label: 'Fuma?', kind: 'boolean' },
    { label: 'Observações da profissional', kind: 'long_text' },
  ],
};

/**
 * Fase 14 — modelos de anamnese configuráveis pela clínica.
 *
 * Salvar um modelo substitui a lista de perguntas: as que vêm com `id` são
 * atualizadas (e as fichas antigas seguem ligadas a elas); as que saíram são
 * removidas, e as respostas já dadas ficam com `question_id` nulo, preservadas
 * pelos snapshots de enunciado e tipo.
 */
@Injectable()
export class AnamnesisFormsService {
  constructor(private readonly tenant: TenantContextService) {}

  async list(orgId: string, includeInactive?: boolean | null) {
    return this.tenant.runWithTenant(orgId, (tx) =>
      tx.anamnesisForm.findMany({
        where: {
          deletedAt: null,
          ...(includeInactive === true ? {} : { active: true }),
        },
        include: INCLUDE,
        orderBy: [{ name: 'asc' }],
      }),
    );
  }

  async get(orgId: string, id: string) {
    if (!isUuid(id)) return null;
    return this.tenant.runWithTenant(orgId, (tx) =>
      tx.anamnesisForm.findFirst({
        where: { id, deletedAt: null },
        include: INCLUDE,
      }),
    );
  }

  async create(orgId: string, memberId: string | null, input: AnamnesisFormInputDto) {
    const v = validate(input);
    if ('errors' in v) return { form: null, errors: v.errors };
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const taken = await nameTaken(tx, v.name, null);
      if (taken) return { form: null, errors: [NAME_TAKEN] };
      const created = await tx.anamnesisForm.create({
        data: {
          organizationId: orgId,
          name: v.name,
          description: v.description,
          active: input.active ?? true,
          createdBy: isUuid(memberId) ? memberId : null,
          questions: {
            create: v.questions.map((q, i) => ({
              organizationId: orgId,
              label: q.label,
              helpText: q.helpText,
              kind: q.kind,
              required: q.required,
              position: i,
              options: q.options,
            })),
          },
        },
        include: INCLUDE,
      });
      return { form: created, errors: [] as UserError[] };
    });
  }

  async update(orgId: string, id: string, input: AnamnesisFormInputDto) {
    if (!isUuid(id)) return { form: null, errors: [NOT_FOUND] };
    const v = validate(input);
    if ('errors' in v) return { form: null, errors: v.errors };
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const existing = await tx.anamnesisForm.findFirst({
        where: { id, deletedAt: null },
        include: { questions: { select: { id: true } } },
      });
      if (!existing) return { form: null, errors: [NOT_FOUND] };
      if (await nameTaken(tx, v.name, id)) {
        return { form: null, errors: [NAME_TAKEN] };
      }

      const known = new Set(existing.questions.map((q) => q.id));
      const kept = new Set<string>();
      for (const q of v.questions) {
        if (q.id != null && known.has(q.id)) kept.add(q.id);
      }

      await tx.anamnesisQuestion.deleteMany({
        where: { formId: id, id: { notIn: [...kept] } },
      });

      for (const [i, q] of v.questions.entries()) {
        const data = {
          label: q.label,
          helpText: q.helpText,
          kind: q.kind,
          required: q.required,
          position: i,
          options: q.options,
        };
        if (q.id != null && kept.has(q.id)) {
          await tx.anamnesisQuestion.update({ where: { id: q.id }, data });
        } else {
          await tx.anamnesisQuestion.create({
            data: { ...data, organizationId: orgId, formId: id },
          });
        }
      }

      const form = await tx.anamnesisForm.update({
        where: { id },
        data: {
          name: v.name,
          description: v.description,
          active: input.active ?? existing.active,
        },
        include: INCLUDE,
      });
      return { form, errors: [] as UserError[] };
    });
  }

  /** Exclusão lógica: as fichas já preenchidas continuam legíveis. */
  async remove(orgId: string, id: string) {
    if (!isUuid(id)) return { form: null, errors: [NOT_FOUND] };
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const existing = await tx.anamnesisForm.findFirst({
        where: { id, deletedAt: null },
      });
      if (!existing) return { form: null, errors: [NOT_FOUND] };
      const form = await tx.anamnesisForm.update({
        where: { id },
        data: { deletedAt: new Date(), active: false },
        include: INCLUDE,
      });
      return { form, errors: [] as UserError[] };
    });
  }

  /** Cria o modelo sugerido; se o nome já existe, acrescenta um sufixo. */
  async createSuggested(orgId: string, memberId: string | null) {
    const base = SUGGESTED.name;
    const name = await this.tenant.runWithTenant(orgId, async (tx) => {
      for (let i = 0; i < 20; i += 1) {
        const candidate = i === 0 ? base : `${base} (${i + 1})`;
        if (!(await nameTaken(tx, candidate, null))) return candidate;
      }
      return `${base} ${Date.now()}`;
    });
    return this.create(orgId, memberId, {
      name,
      description: SUGGESTED.description,
      active: true,
      questions: SUGGESTED.questions,
    });
  }
}

const NAME_TAKEN = err(
  'NAME_TAKEN',
  'Já existe um modelo com esse nome.',
  'name',
);

async function nameTaken(
  tx: TenantPrismaClient,
  name: string,
  exceptId: string | null,
): Promise<boolean> {
  const rows = await tx.anamnesisForm.findMany({
    where: { deletedAt: null, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true, name: true },
  });
  const wanted = name.trim().toLowerCase();
  return rows.some((r) => r.name.trim().toLowerCase() === wanted);
}

type ValidQuestion = {
  id: string | null;
  label: string;
  helpText: string | null;
  kind: QuestionKind;
  required: boolean;
  options: string[];
};

type ValidForm = {
  name: string;
  description: string | null;
  questions: ValidQuestion[];
};

function validate(input: AnamnesisFormInputDto): ValidForm | { errors: UserError[] } {
  const name = (input.name ?? '').trim();
  if (name.length < 2 || name.length > 120) {
    return {
      errors: [err('INVALID_NAME', 'Informe o nome do modelo (2 a 120 caracteres).', 'name')],
    };
  }
  const description = (input.description ?? '').trim();
  if (description.length > 300) {
    return {
      errors: [err('DESCRIPTION_TOO_LONG', 'A descrição passa de 300 caracteres.', 'description')],
    };
  }
  const list = input.questions ?? [];
  if (list.length < 1 || list.length > 100) {
    return {
      errors: [err('INVALID_QUESTIONS', 'O modelo precisa de 1 a 100 perguntas.', 'questions')],
    };
  }

  const questions: ValidQuestion[] = [];
  for (const [i, q] of list.entries()) {
    const field = `questions.${i}`;
    const label = (q.label ?? '').trim();
    if (label.length < 2 || label.length > 300) {
      return {
        errors: [
          err('INVALID_LABEL', `Pergunta ${i + 1}: informe o enunciado (2 a 300 caracteres).`, `${field}.label`),
        ],
      };
    }
    if (!isQuestionKind(q.kind)) {
      return {
        errors: [
          err('INVALID_KIND', `Pergunta ${i + 1}: tipo "${q.kind}" não existe.`, `${field}.kind`),
        ],
      };
    }
    const helpText = (q.helpText ?? '').trim();
    if (helpText.length > 300) {
      return {
        errors: [
          err('HELP_TOO_LONG', `Pergunta ${i + 1}: a ajuda passa de 300 caracteres.`, `${field}.helpText`),
        ],
      };
    }

    let options: string[] = [];
    if (isChoiceKind(q.kind)) {
      options = [...new Set((q.options ?? []).map((o) => (o ?? '').trim()).filter(Boolean))];
      if (options.length < 2 || options.length > 50) {
        return {
          errors: [
            err('INVALID_OPTIONS', `Pergunta ${i + 1}: informe de 2 a 50 opções diferentes.`, `${field}.options`),
          ],
        };
      }
      const tooLong = options.find((o) => o.length > 120);
      if (tooLong !== undefined) {
        return {
          errors: [
            err('OPTION_TOO_LONG', `Pergunta ${i + 1}: a opção "${tooLong.slice(0, 20)}…" passa de 120 caracteres.`, `${field}.options`),
          ],
        };
      }
    }

    questions.push({
      id: isUuid(q.id) ? q.id : null,
      label,
      helpText: helpText.length > 0 ? helpText : null,
      kind: q.kind,
      required: q.required ?? false,
      options,
    });
  }

  return { name, description: description.length > 0 ? description : null, questions };
}
