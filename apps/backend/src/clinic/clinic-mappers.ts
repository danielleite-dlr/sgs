/**
 * Fase 14 — tradução das linhas do Prisma para as formas do GraphQL.
 * Puro: sem I/O.
 */
import { decodeAnswer, displayAnswer } from './anamnesis-value';

interface ClinicalRecordRow {
  id: string;
  clientId: string;
  appointmentId: string | null;
  professionalMemberId: string | null;
  performedAt: Date;
  procedureName: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  client?: { fullName: string } | null;
  professional?: { displayName: string } | null;
}

export function toClinicalRecordDto(r: ClinicalRecordRow) {
  return {
    id: r.id,
    clientId: r.clientId,
    clientName: r.client?.fullName ?? '',
    appointmentId: r.appointmentId,
    professionalMemberId: r.professionalMemberId,
    professionalName: r.professional?.displayName ?? null,
    performedAt: r.performedAt,
    procedureName: r.procedureName,
    notes: r.notes,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

interface QuestionRow {
  id: string;
  label: string;
  helpText: string | null;
  kind: string;
  required: boolean;
  position: number;
  options: unknown;
}

export function toQuestionDto(q: QuestionRow) {
  return {
    id: q.id,
    label: q.label,
    helpText: q.helpText,
    kind: q.kind,
    required: q.required,
    position: q.position,
    options: Array.isArray(q.options)
      ? q.options.filter((o): o is string => typeof o === 'string')
      : [],
  };
}

interface FormRow {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
  questions?: QuestionRow[];
  _count?: { responses: number };
}

export function toFormDto(f: FormRow) {
  const questions = (f.questions ?? []).map(toQuestionDto);
  return {
    id: f.id,
    name: f.name,
    description: f.description,
    active: f.active,
    questions,
    questionCount: questions.length,
    responseCount: f._count?.responses ?? 0,
    createdAt: f.createdAt,
    updatedAt: f.updatedAt,
  };
}

interface AnswerRow {
  id: string;
  questionId: string | null;
  labelSnapshot: string;
  kindSnapshot: string;
  position: number;
  value: unknown;
}

export function toAnswerDto(a: AnswerRow) {
  const value = decodeAnswer(a.kindSnapshot, a.value);
  return {
    id: a.id,
    questionId: a.questionId,
    label: a.labelSnapshot,
    kind: a.kindSnapshot,
    position: a.position,
    display: displayAnswer(a.kindSnapshot, value),
    ...value,
  };
}

interface ResponseRow {
  id: string;
  clientId: string;
  formId: string | null;
  clinicalRecordId: string | null;
  filledByMemberId: string | null;
  formNameSnapshot: string;
  filledAt: Date;
  createdAt: Date;
  updatedAt: Date;
  client?: { fullName: string } | null;
  filledBy?: { displayName: string } | null;
  answers?: AnswerRow[];
}

export function toResponseDto(r: ResponseRow) {
  return {
    id: r.id,
    clientId: r.clientId,
    clientName: r.client?.fullName ?? '',
    formId: r.formId,
    formName: r.formNameSnapshot,
    clinicalRecordId: r.clinicalRecordId,
    filledByMemberId: r.filledByMemberId,
    filledByName: r.filledBy?.displayName ?? null,
    filledAt: r.filledAt,
    answers: (r.answers ?? []).map(toAnswerDto),
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}
