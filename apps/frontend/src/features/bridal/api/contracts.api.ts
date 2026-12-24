import { gql } from '@apollo/client';

/** Todos os campos do tipo `Contract` (SDL em backend/src/graphql/schema/contracts.graphql). */
export const CONTRACT_FIELDS = gql`
  fragment ContractFields on Contract {
    id
    code
    status
    groupId
    groupName
    eventDate
    brideClientId
    brideName
    bridePhone
    eventKind
    contractorClientId
    contractorName
    contractorPhone
    paymentMode
    discountDescription
    packageName
    currentSnapshotFormat
    installments {
      seq
      dueDate
      amount
      paidAmount
      pendingAmount
      state
      overdue
    }
    packageId
    itemsTotal
    discountAmount
    totalAmount
    depositAmount
    balanceDueDaysBefore
    balanceDueDate
    paid
    balance
    depositPaid
    depositPending
    settled
    daysToBalanceDue
    balanceDueSoon
    balanceOverdue
    depositOverdue
    currentVersion
    acceptedVersion
    needsAcceptance
    linkGeneratedAt
    linkExpiresAt
    acceptedAt
    acceptanceSource
    manualSignatureNote
    acceptance {
      acceptedName
      acceptedCpfMasked
      acceptedAt
      ip
      textSha256
      version
    }
    currentText
    currentTextSha256
    items {
      id
      groupMemberId
      personName
      serviceId
      packageId
      description
      quantity
      unitPrice
      total
      purpose
      isPackageItem
    }
    payments {
      id
      kind
      method
      amount
      paidAt
      memberId
      reversesPaymentId
      reversed
      note
    }
    cancelledAt
    cancelReason
    cancelledByParty
    createdAt
  }
`;

export const ContractsQuery = gql`
  ${CONTRACT_FIELDS}
  query Contracts($status: String, $derived: String) {
    contracts(status: $status, derived: $derived) {
      ...ContractFields
    }
  }
`;

export const ContractQuery = gql`
  ${CONTRACT_FIELDS}
  query Contract($id: UUID!) {
    contract(id: $id) {
      ...ContractFields
    }
  }
`;

export const CreateContractMutation = gql`
  ${CONTRACT_FIELDS}
  mutation CreateContract($input: CreateContractInput!) {
    createContract(input: $input) {
      contract {
        ...ContractFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const UpdateContractMutation = gql`
  ${CONTRACT_FIELDS}
  mutation UpdateContract($id: UUID!, $input: UpdateContractInput!) {
    updateContract(id: $id, input: $input) {
      contract {
        ...ContractFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const GenerateContractLinkMutation = gql`
  ${CONTRACT_FIELDS}
  mutation GenerateContractLink($id: UUID!) {
    generateContractLink(id: $id) {
      url
      expiresAt
      contract {
        ...ContractFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const MarkContractSignedMutation = gql`
  ${CONTRACT_FIELDS}
  mutation MarkContractSigned($id: UUID!, $signedAt: DateTime!, $note: String) {
    markContractSigned(id: $id, signedAt: $signedAt, note: $note) {
      contract {
        ...ContractFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const MarkContractsSignedMutation = gql`
  ${CONTRACT_FIELDS}
  mutation MarkContractsSigned($ids: [UUID!]!, $signedAt: DateTime!, $note: String) {
    markContractsSigned(ids: $ids, signedAt: $signedAt, note: $note) {
      contracts {
        ...ContractFields
      }
      failures {
        id
        code
        message
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

const SETTINGS_FIELDS = `
  balanceDueDaysBefore
  cancellationClause
  isDefaultClause
  alertDepositUnpaidDays
  alertNotAcceptedDays
  alertCompanionDepositDays
  alertGroupWithoutContractDays
  scheduleDayStart
  scheduleDayEnd
  studio {
    name
    cnpj
    address
    representative
    representativeRg
    forumCity
    forumUf
  }
  withdrawalNoticeDays
  texts {
    title
    intro
    parties
    trialNote
    clauses
  }
  textsDefault {
    title
    intro
    parties
    trialNote
    clauses
  }
  defaultTexts {
    title
    intro
    parties
    trialNote
    clauses
  }
  textVariables
  letterhead {
    sha256
    mimeType
    width
    height
    sizeBytes
    originalFilename
    uploadedAt
  }
  zapsign {
    configured
    tokenLast4
    sandbox
    signerName
    signerEmail
    webhookUrl
    webhookHeader
    webhookUrlWithSecret
    webhookRegistered
    webhookError
  }
`;

export const ContractSettingsQuery = gql`
  query ContractSettings {
    contractSettings {
      ${SETTINGS_FIELDS}
    }
  }
`;

export const UpdateContractSettingsMutation = gql`
  mutation UpdateContractSettings($input: UpdateContractSettingsInput!) {
    updateContractSettings(input: $input) {
      settings {
        ${SETTINGS_FIELDS}
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const UploadContractLetterheadMutation = gql`
  mutation UploadContractLetterhead($input: UploadContractLetterheadInput!) {
    uploadContractLetterhead(input: $input) {
      settings {
        ${SETTINGS_FIELDS}
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const RemoveContractLetterheadMutation = gql`
  mutation RemoveContractLetterhead {
    removeContractLetterhead {
      settings {
        ${SETTINGS_FIELDS}
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const RecordContractPaymentMutation = gql`
  ${CONTRACT_FIELDS}
  mutation RecordContractPayment($input: RecordContractPaymentInput!) {
    recordContractPayment(input: $input) {
      contract {
        ...ContractFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const ReverseContractPaymentMutation = gql`
  ${CONTRACT_FIELDS}
  mutation ReverseContractPayment($input: ReverseContractPaymentInput!) {
    reverseContractPayment(input: $input) {
      contract {
        ...ContractFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const ContractCancellationPreviewQuery = gql`
  query ContractCancellationPreview($contractId: UUID!, $party: String!) {
    contractCancellationPreview(contractId: $contractId, party: $party) {
      paid
      retained
      refund
      party
    }
  }
`;

export const CancelContractMutation = gql`
  ${CONTRACT_FIELDS}
  mutation CancelContract($input: CancelContractInput!) {
    cancelContract(input: $input) {
      contract {
        ...ContractFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const ContractReadinessQuery = gql`
  query ContractReadiness($id: UUID!) {
    contractReadiness(id: $id) {
      ready
      missing {
        code
        label
        target
        targetId
      }
    }
  }
`;

export const ContractPdfQuery = gql`
  query ContractPdf($id: UUID!) {
    contractPdf(id: $id) {
      filename
      base64
    }
  }
`;

/** Prévia em PDF do formulário de contrato (somente leitura, não grava nada). */
export const ContractPreviewPdfQuery = gql`
  query ContractPreviewPdf($input: ContractPreviewInput!) {
    contractPreviewPdf(input: $input) {
      filename
      base64
      errors {
        code
        message
        field
      }
    }
  }
`;

export interface ContractPreviewPdfResult {
  contractPreviewPdf: {
    filename: string | null;
    base64: string | null;
    errors: { code: string; message: string; field: string | null }[];
  };
}

/** O contrato em branco (mesmo PDF, com papel timbrado), para o painel abrir já mostrando. */
export const ContractModelPdfQuery = gql`
  query ContractModelPdf($kind: String!) {
    contractModelPdf(kind: $kind) {
      filename
      base64
      errors {
        code
        message
        field
      }
    }
  }
`;

export interface ContractModelPdfResult {
  contractModelPdf: {
    filename: string | null;
    base64: string | null;
    errors: { code: string; message: string; field: string | null }[];
  };
}

/** Consulta mínima do grupo para o formulário (independente do api do 04-13). */
export const ContractGroupQuery = gql`
  query ContractGroup($id: UUID!) {
    bridalGroup(id: $id) {
      id
      name
      eventDate
      eventTime
      status
      contractId
      packageId
      members {
        id
        clientName
        role
        coveredByContract
        services {
          id
          serviceId
          serviceName
          purpose
        }
      }
    }
  }
`;

export const ContractPackagesQuery = gql`
  query ContractPackages {
    packages {
      id
      name
      price
      depositKind
      depositValue
    }
  }
`;

/** Preços-base dos serviços para pré-preencher os itens. */
export const ContractServicesQuery = gql`
  query ContractServices {
    services {
      id
      name
      basePrice
    }
  }
`;

// ---- Tipos ----

export interface UserError {
  code: string;
  message: string;
  field?: string | null;
}

export interface ContractItemData {
  id: string;
  groupMemberId: string;
  personName: string;
  serviceId: string;
  packageId: string | null;
  description: string;
  quantity: number;
  unitPrice: string;
  total: string;
  purpose: string;
  isPackageItem: boolean;
}

export interface ContractInstallmentData {
  seq: number;
  dueDate: string;
  amount: string;
  paidAmount: string;
  pendingAmount: string;
  /** paid | partial | open */
  state: string;
  overdue: boolean;
}

export interface ContractMissingField {
  code: string;
  label: string;
  /** client | group | contract | settings */
  target: string;
  targetId: string | null;
}
export interface ContractReadinessResult {
  contractReadiness: { ready: boolean; missing: ContractMissingField[] };
}

export interface ContractPaymentData {
  id: string;
  kind: string;
  method: string;
  amount: string;
  paidAt: string;
  memberId: string | null;
  reversesPaymentId: string | null;
  reversed: boolean;
  note: string | null;
}

export interface ContractAcceptanceData {
  acceptedName: string;
  acceptedCpfMasked: string;
  acceptedAt: string;
  ip: string;
  textSha256: string;
  version: number;
}

export interface ContractData {
  id: string;
  code: string;
  status: string;
  groupId: string;
  groupName: string;
  eventDate: string;
  brideClientId: string;
  brideName: string;
  bridePhone: string | null;
  contractorPhone: string | null;
  eventKind: string;
  contractorClientId: string;
  contractorName: string;
  /** sinal | sinal_parcelado | a_vista */
  paymentMode: string;
  discountDescription: string | null;
  packageName: string | null;
  currentSnapshotFormat: number;
  installments: ContractInstallmentData[];
  packageId: string | null;
  itemsTotal: string;
  discountAmount: string;
  totalAmount: string;
  depositAmount: string;
  balanceDueDaysBefore: number;
  balanceDueDate: string;
  paid: string;
  balance: string;
  depositPaid: string;
  depositPending: string;
  settled: boolean;
  daysToBalanceDue: number;
  balanceDueSoon: boolean;
  balanceOverdue: boolean;
  depositOverdue: boolean;
  currentVersion: number;
  acceptedVersion: number | null;
  needsAcceptance: boolean;
  linkGeneratedAt: string | null;
  linkExpiresAt: string | null;
  acceptedAt: string | null;
  /** online (link público), zapsign ou manual (assinado fora do sistema). */
  acceptanceSource: string | null;
  manualSignatureNote: string | null;
  acceptance: ContractAcceptanceData | null;
  currentText: string;
  currentTextSha256: string;
  items: ContractItemData[];
  payments: ContractPaymentData[];
  cancelledAt: string | null;
  cancelReason: string | null;
  cancelledByParty: string | null;
  createdAt: string;
}

export interface ContractPayloadResult {
  contract: ContractData | null;
  errors: UserError[];
}

export interface ContractsResult {
  contracts: ContractData[];
}
export interface ContractResult {
  contract: ContractData | null;
}
export interface CreateContractResult {
  createContract: ContractPayloadResult;
}
export interface UpdateContractResult {
  updateContract: ContractPayloadResult;
}
export interface MarkContractSignedResult {
  markContractSigned: {
    contract: ContractData | null;
    errors: UserError[];
  };
}

/** Um contrato que o lote recusou; o resto do lote foi marcado assim mesmo. */
export interface ContractSignFailure {
  id: string;
  code: string;
  message: string;
}

export interface MarkContractsSignedResult {
  markContractsSigned: {
    contracts: ContractData[];
    failures: ContractSignFailure[];
    errors: UserError[];
  };
}

export interface GenerateContractLinkResult {
  generateContractLink: {
    url: string | null;
    expiresAt: string | null;
    contract: ContractData | null;
    errors: UserError[];
  };
}
export interface RecordContractPaymentResult {
  recordContractPayment: ContractPayloadResult;
}
export interface ReverseContractPaymentResult {
  reverseContractPayment: ContractPayloadResult;
}
export interface CancelContractResult {
  cancelContract: ContractPayloadResult;
}
export interface ContractCancellationPreviewResult {
  contractCancellationPreview: {
    paid: string;
    retained: string;
    refund: string;
    party: string;
  };
}
export interface ContractPdfResult {
  contractPdf: { filename: string; base64: string } | null;
}

export type ContractTextSection = 'title' | 'intro' | 'parties' | 'trialNote' | 'clauses';
export type ContractTextsData = Record<ContractTextSection, string>;
export type ContractTextsDefaultFlags = Record<ContractTextSection, boolean>;

export interface ContractStudioData {
  name: string;
  cnpj: string;
  address: string;
  representative: string;
  representativeRg: string;
  forumCity: string;
  forumUf: string;
}

export interface ContractLetterheadData {
  sha256: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  originalFilename: string;
  uploadedAt: string;
}

export interface ContractSettingsData {
  balanceDueDaysBefore: number;
  cancellationClause: string;
  isDefaultClause: boolean;
  alertDepositUnpaidDays: number;
  alertNotAcceptedDays: number;
  alertCompanionDepositDays: number;
  /** Dias antes do evento em que grupo sem contrato vira alerta (quick 261217-gsc). */
  alertGroupWithoutContractDays: number;
  scheduleDayStart: string;
  scheduleDayEnd: string;
  studio: ContractStudioData;
  withdrawalNoticeDays: number;
  texts: ContractTextsData;
  textsDefault: ContractTextsDefaultFlags;
  defaultTexts: ContractTextsData;
  textVariables: string[];
  letterhead: ContractLetterheadData | null;
  zapsign: ContractZapSignData;
}

/** Credencial da ZapSign. O token nunca vem inteiro — só os 4 últimos. */
export interface ContractZapSignData {
  configured: boolean;
  tokenLast4: string | null;
  sandbox: boolean;
  signerName: string;
  signerEmail: string;
  webhookUrl: string | null;
  webhookHeader: string | null;
  webhookUrlWithSecret: string | null;
  webhookRegistered: boolean;
  webhookError: string | null;
}
export interface ContractSettingsResult {
  contractSettings: ContractSettingsData;
}
export interface UpdateContractSettingsResult {
  updateContractSettings: {
    settings: ContractSettingsData | null;
    errors: UserError[];
  };
}

export interface UploadContractLetterheadResult {
  uploadContractLetterhead: {
    settings: ContractSettingsData | null;
    errors: UserError[];
  };
}
export interface RemoveContractLetterheadResult {
  removeContractLetterhead: {
    settings: ContractSettingsData | null;
    errors: UserError[];
  };
}

export interface ContractGroupMember {
  id: string;
  clientName: string;
  role: string;
  coveredByContract: boolean;
  services: Array<{
    id: string;
    serviceId: string;
    serviceName: string;
    purpose: string;
  }>;
}
export interface ContractGroupResult {
  bridalGroup: {
    id: string;
    name: string;
    eventDate: string;
    eventTime: string | null;
    status: string;
    contractId: string | null;
    packageId: string | null;
    members: ContractGroupMember[];
  } | null;
}
export interface ContractPackagesResult {
  packages: Array<{
    id: string;
    name: string;
    price: string;
    depositKind: 'fixed' | 'percent' | null;
    depositValue: string | null;
  }>;
}
export interface ContractServicesResult {
  services: Array<{ id: string; name: string; basePrice: string }>;
}

// ===== Fase 16: assinatura eletrônica (ZapSign) =====

const SIGNATURE_FIELDS = `
  id
  provider
  status
  sandbox
  version
  hasSignedFile
  refusedReason
  createdAt
  signers {
    party
    name
    email
    signUrl
    status
    signedAt
  }
`;

export const ContractSignatureQuery = gql`
  query ContractSignature($contractId: ID!) {
    contractSignature(contractId: $contractId) {
      ${SIGNATURE_FIELDS}
    }
  }
`;

export const GenerateContractSignatureLinkMutation = gql`
  mutation GenerateContractSignatureLink($contractId: ID!) {
    generateContractSignatureLink(contractId: $contractId) {
      request {
        ${SIGNATURE_FIELDS}
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export interface ContractSignatureSignerData {
  party: 'contractor' | 'studio';
  name: string;
  email: string | null;
  signUrl: string;
  status: string;
  signedAt: string | null;
}

export interface ContractSignatureData {
  id: string;
  provider: string;
  status: string;
  sandbox: boolean;
  version: number;
  hasSignedFile: boolean;
  refusedReason: string | null;
  createdAt: string;
  signers: ContractSignatureSignerData[];
}

export interface ContractSignatureResult {
  contractSignature: ContractSignatureData | null;
}

/**
 * A via assinada pelas duas partes. O base64 é o PDF inteiro, então a consulta fica fora
 * da tela do contrato até haver assinatura concluída (`skip` no componente).
 */
export const ContractSignedDocumentQuery = gql`
  query ContractSignedDocument($contractId: ID!) {
    contractSignedDocument(contractId: $contractId) {
      filename
      base64
      sha256
      sizeBytes
      signedAt
    }
  }
`;

export interface ContractSignedDocumentData {
  filename: string;
  base64: string;
  sha256: string;
  sizeBytes: number;
  signedAt: string | null;
}

export interface ContractSignedDocumentResult {
  contractSignedDocument: ContractSignedDocumentData | null;
}

export interface GenerateContractSignatureLinkResult {
  generateContractSignatureLink: {
    request: ContractSignatureData | null;
    errors: UserError[];
  };
}
