import { gql } from '@apollo/client';

/**
 * Fase 14 — Clínica de estética: prontuário e anamnese.
 * Dado de saúde: as telas só existem com os módulos `prontuario` / `anamnese`
 * ligados para a empresa e com as permissões clinical.* / anamnesis.*.
 */

export type QuestionKind =
  | 'text'
  | 'long_text'
  | 'boolean'
  | 'single_choice'
  | 'multi_choice'
  | 'number'
  | 'date';

export const QUESTION_KIND_LABEL: Record<QuestionKind, string> = {
  text: 'Texto curto',
  long_text: 'Texto longo',
  boolean: 'Sim / Não',
  single_choice: 'Escolha única',
  multi_choice: 'Múltipla escolha',
  number: 'Número',
  date: 'Data',
};

export const QUESTION_KINDS: QuestionKind[] = [
  'text',
  'long_text',
  'boolean',
  'single_choice',
  'multi_choice',
  'number',
  'date',
];

export function isChoiceKind(kind: QuestionKind): boolean {
  return kind === 'single_choice' || kind === 'multi_choice';
}

export interface UserError {
  code: string;
  message: string;
  field: string | null;
}

export interface AnamnesisAnswer {
  id: string;
  questionId: string | null;
  label: string;
  kind: QuestionKind;
  position: number;
  display: string;
  textValue: string | null;
  booleanValue: boolean | null;
  numberValue: number | null;
  dateValue: string | null;
  optionValues: string[];
}

export interface AnamnesisResponse {
  id: string;
  clientId: string;
  clientName: string;
  formId: string | null;
  formName: string;
  clinicalRecordId: string | null;
  filledByMemberId: string | null;
  filledByName: string | null;
  filledAt: string;
  answers: AnamnesisAnswer[];
  createdAt: string;
  updatedAt: string;
}

export interface ClinicalRecord {
  id: string;
  clientId: string;
  clientName: string;
  appointmentId: string | null;
  professionalMemberId: string | null;
  professionalName: string | null;
  performedAt: string;
  procedureName: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  anamnesisResponses?: AnamnesisResponse[];
}

export interface AnamnesisQuestion {
  id: string;
  label: string;
  helpText: string | null;
  kind: QuestionKind;
  required: boolean;
  position: number;
  options: string[];
}

export interface AnamnesisForm {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  questions: AnamnesisQuestion[];
  questionCount: number;
  responseCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClinicalRecordInput {
  clientId: string;
  appointmentId?: string | null;
  professionalMemberId?: string | null;
  performedAt?: string | null;
  procedureName: string;
  notes?: string | null;
}

export interface AnamnesisQuestionInput {
  id?: string | null;
  label: string;
  helpText?: string | null;
  kind: QuestionKind;
  required?: boolean | null;
  options?: string[] | null;
}

export interface AnamnesisFormInput {
  name: string;
  description?: string | null;
  active?: boolean | null;
  questions: AnamnesisQuestionInput[];
}

export interface AnamnesisAnswerInput {
  questionId: string;
  textValue?: string | null;
  booleanValue?: boolean | null;
  numberValue?: number | null;
  dateValue?: string | null;
  optionValues?: string[] | null;
}

export interface AnamnesisResponseInput {
  formId: string;
  clientId: string;
  clinicalRecordId?: string | null;
  filledAt?: string | null;
  answers: AnamnesisAnswerInput[];
}

export interface ClinicalRecordPayload {
  record: ClinicalRecord | null;
  errors: UserError[];
}

export interface AnamnesisFormPayload {
  form: AnamnesisForm | null;
  errors: UserError[];
}

export interface AnamnesisResponsePayload {
  response: AnamnesisResponse | null;
  errors: UserError[];
}

const CLINICAL_RECORD_FIELDS = `
  id
  clientId
  clientName
  appointmentId
  professionalMemberId
  professionalName
  performedAt
  procedureName
  notes
  createdAt
  updatedAt
`;

const ANAMNESIS_RESPONSE_FIELDS = `
  id
  clientId
  clientName
  formId
  formName
  clinicalRecordId
  filledByMemberId
  filledByName
  filledAt
  createdAt
  updatedAt
  answers {
    id
    questionId
    label
    kind
    position
    display
    textValue
    booleanValue
    numberValue
    dateValue
    optionValues
  }
`;

const ANAMNESIS_FORM_FIELDS = `
  id
  name
  description
  active
  questionCount
  responseCount
  createdAt
  updatedAt
  questions {
    id
    label
    helpText
    kind
    required
    position
    options
  }
`;

// ===== Prontuário =====

export const ClinicalRecordsQuery = gql`
  query ClinicalRecords($clientId: ID, $limit: Int, $offset: Int) {
    clinicalRecords(clientId: $clientId, limit: $limit, offset: $offset) {
      ${CLINICAL_RECORD_FIELDS}
    }
  }
`;

export const ClinicalRecordQuery = gql`
  query ClinicalRecord($id: ID!) {
    clinicalRecord(id: $id) {
      ${CLINICAL_RECORD_FIELDS}
      anamnesisResponses {
        ${ANAMNESIS_RESPONSE_FIELDS}
      }
    }
  }
`;

export const CreateClinicalRecordMutation = gql`
  mutation CreateClinicalRecord($input: ClinicalRecordInput!) {
    createClinicalRecord(input: $input) {
      record { ${CLINICAL_RECORD_FIELDS} }
      errors { code message field }
    }
  }
`;

export const UpdateClinicalRecordMutation = gql`
  mutation UpdateClinicalRecord($id: ID!, $input: ClinicalRecordInput!) {
    updateClinicalRecord(id: $id, input: $input) {
      record { ${CLINICAL_RECORD_FIELDS} }
      errors { code message field }
    }
  }
`;

export const DeleteClinicalRecordMutation = gql`
  mutation DeleteClinicalRecord($id: ID!) {
    deleteClinicalRecord(id: $id) {
      record { id }
      errors { code message field }
    }
  }
`;

// ===== Anamnese: modelos =====

export const AnamnesisFormsQuery = gql`
  query AnamnesisForms($includeInactive: Boolean) {
    anamnesisForms(includeInactive: $includeInactive) {
      ${ANAMNESIS_FORM_FIELDS}
    }
  }
`;

export const CreateAnamnesisFormMutation = gql`
  mutation CreateAnamnesisForm($input: AnamnesisFormInput!) {
    createAnamnesisForm(input: $input) {
      form { ${ANAMNESIS_FORM_FIELDS} }
      errors { code message field }
    }
  }
`;

export const UpdateAnamnesisFormMutation = gql`
  mutation UpdateAnamnesisForm($id: ID!, $input: AnamnesisFormInput!) {
    updateAnamnesisForm(id: $id, input: $input) {
      form { ${ANAMNESIS_FORM_FIELDS} }
      errors { code message field }
    }
  }
`;

export const DeleteAnamnesisFormMutation = gql`
  mutation DeleteAnamnesisForm($id: ID!) {
    deleteAnamnesisForm(id: $id) {
      form { id }
      errors { code message field }
    }
  }
`;

export const CreateSuggestedAnamnesisFormMutation = gql`
  mutation CreateSuggestedAnamnesisForm {
    createSuggestedAnamnesisForm {
      form { ${ANAMNESIS_FORM_FIELDS} }
      errors { code message field }
    }
  }
`;

// ===== Anamnese: fichas =====

export const AnamnesisResponsesQuery = gql`
  query AnamnesisResponses($clientId: ID, $formId: ID, $limit: Int, $offset: Int) {
    anamnesisResponses(clientId: $clientId, formId: $formId, limit: $limit, offset: $offset) {
      ${ANAMNESIS_RESPONSE_FIELDS}
    }
  }
`;

export const CreateAnamnesisResponseMutation = gql`
  mutation CreateAnamnesisResponse($input: AnamnesisResponseInput!) {
    createAnamnesisResponse(input: $input) {
      response { ${ANAMNESIS_RESPONSE_FIELDS} }
      errors { code message field }
    }
  }
`;

export const UpdateAnamnesisResponseMutation = gql`
  mutation UpdateAnamnesisResponse($id: ID!, $input: AnamnesisResponseInput!) {
    updateAnamnesisResponse(id: $id, input: $input) {
      response { ${ANAMNESIS_RESPONSE_FIELDS} }
      errors { code message field }
    }
  }
`;

export const DeleteAnamnesisResponseMutation = gql`
  mutation DeleteAnamnesisResponse($id: ID!) {
    deleteAnamnesisResponse(id: $id) {
      response { id }
      errors { code message field }
    }
  }
`;
