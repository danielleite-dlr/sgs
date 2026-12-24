import { gql } from '@apollo/client';

/** Campos do grupo sem agendamentos (usado na listagem — appointments pode carregar até 1000). */
export const BRIDAL_GROUP_LIST_FIELDS = gql`
  fragment BridalGroupListFields on BridalGroup {
    id
    name
    eventDate
    readyBy
    companionsReadyBy
    locationKind
    locationAddress
    locationName
    eventKind
    responsibleClientId
    responsibleName
    eventTime
    travelMinutesBefore
    travelMinutesAfter
    status
    notes
    cancelReason
    contractId
    contractCode
    contractStatus
    contractNotRequired
    contractNotRequiredReason
    packageId
    packageName
    appointmentCount
    unscheduledServiceCount
    assistantRequired
    assistantPending
    assistantMemberId
    assistantName
    assistantDailyRate
    createdAt
    members {
      id
      clientId
      clientName
      clientPhone
      role
      relationLabel
      coveredByContract
      hasClosedComanda
      unscheduledServiceIds
      services {
        id
        serviceId
        serviceName
        durationMinutes
        purpose
      }
    }
  }
`;

export const BRIDAL_GROUP_FIELDS = gql`
  fragment BridalGroupFields on BridalGroup {
    ...BridalGroupListFields
    appointments {
      id
      groupMemberId
      clientName
      serviceName
      professionalId
      professionalName
      startsAt
      endsAt
      status
      purpose
      covered
      comandaId
      comandaStatus
    }
  }
  ${BRIDAL_GROUP_LIST_FIELDS}
`;

export const BridalGroupsQuery = gql`
  query BridalGroups($status: String, $from: String, $to: String) {
    bridalGroups(status: $status, from: $from, to: $to) {
      ...BridalGroupListFields
    }
  }
  ${BRIDAL_GROUP_LIST_FIELDS}
`;

export const BridalGroupQuery = gql`
  query BridalGroup($id: UUID!) {
    bridalGroup(id: $id) {
      ...BridalGroupFields
    }
  }
  ${BRIDAL_GROUP_FIELDS}
`;

export const CreateBridalGroupMutation = gql`
  mutation CreateBridalGroup($input: CreateBridalGroupInput!) {
    createBridalGroup(input: $input) {
      group {
        ...BridalGroupFields
      }
      warning
      errors {
        code
        message
        field
      }
    }
  }
  ${BRIDAL_GROUP_FIELDS}
`;

export const UpdateBridalGroupMutation = gql`
  mutation UpdateBridalGroup($id: UUID!, $input: BridalGroupFieldsInput!) {
    updateBridalGroup(id: $id, input: $input) {
      group {
        ...BridalGroupFields
      }
      warning
      errors {
        code
        message
        field
      }
    }
  }
  ${BRIDAL_GROUP_FIELDS}
`;

export const AddBridalGroupMemberMutation = gql`
  mutation AddBridalGroupMember($groupId: UUID!, $person: BridalPersonInput!) {
    addBridalGroupMember(groupId: $groupId, person: $person) {
      group {
        ...BridalGroupFields
      }
      warning
      errors {
        code
        message
        field
      }
    }
  }
  ${BRIDAL_GROUP_FIELDS}
`;

export const RemoveBridalGroupMemberMutation = gql`
  mutation RemoveBridalGroupMember($memberId: UUID!) {
    removeBridalGroupMember(memberId: $memberId) {
      group {
        ...BridalGroupFields
      }
      warning
      errors {
        code
        message
        field
      }
    }
  }
  ${BRIDAL_GROUP_FIELDS}
`;

export const SetBridalMemberCoverageMutation = gql`
  mutation SetBridalMemberCoverage($memberId: UUID!, $covered: Boolean!) {
    setBridalMemberCoverage(memberId: $memberId, covered: $covered) {
      group {
        ...BridalGroupFields
      }
      warning
      errors {
        code
        message
        field
      }
    }
  }
  ${BRIDAL_GROUP_FIELDS}
`;

export const SetBridalMemberServicesMutation = gql`
  mutation SetBridalMemberServices($memberId: UUID!, $services: [BridalMemberServiceInput!]!) {
    setBridalMemberServices(memberId: $memberId, services: $services) {
      group {
        ...BridalGroupFields
      }
      warning
      errors {
        code
        message
        field
      }
    }
  }
  ${BRIDAL_GROUP_FIELDS}
`;

export const ScheduleBridalEventMutation = gql`
  mutation ScheduleBridalEvent($input: ScheduleBridalEventInput!) {
    scheduleBridalEvent(input: $input) {
      appointmentIds
      group {
        ...BridalGroupFields
      }
      errors {
        code
        message
        field
      }
    }
  }
  ${BRIDAL_GROUP_FIELDS}
`;

/** Quick 261218-rfz: cancela a agenda do evento e devolve o grupo ao painel de sugestão. */
export const ResetBridalEventScheduleMutation = gql`
  mutation ResetBridalEventSchedule($groupId: UUID!) {
    resetBridalEventSchedule(groupId: $groupId) {
      group {
        ...BridalGroupFields
      }
      errors {
        code
        message
        field
      }
    }
  }
  ${BRIDAL_GROUP_FIELDS}
`;

export const CancelBridalGroupMutation = gql`
  mutation CancelBridalGroup($input: CancelBridalGroupInput!) {
    cancelBridalGroup(input: $input) {
      group {
        ...BridalGroupFields
      }
      warning
      errors {
        code
        message
        field
      }
    }
  }
  ${BRIDAL_GROUP_FIELDS}
`;

export const DeleteBridalGroupPermanentlyMutation = gql`
  mutation DeleteBridalGroupPermanently($id: UUID!) {
    deleteBridalGroupPermanently(id: $id) {
      deletedId
      errors {
        code
        message
        field
      }
    }
  }
`;

export const BridalAssistantCandidatesQuery = gql`
  query BridalAssistantCandidates($groupId: UUID!) {
    bridalAssistantCandidates(groupId: $groupId) {
      memberId
      displayName
      available
      reason
      current
    }
  }
`;

export const SetBridalGroupAssistantMutation = gql`
  mutation SetBridalGroupAssistant($groupId: UUID!, $memberId: UUID) {
    setBridalGroupAssistant(groupId: $groupId, memberId: $memberId) {
      group {
        ...BridalGroupFields
      }
      warning
      errors {
        code
        message
        field
      }
    }
  }
  ${BRIDAL_GROUP_FIELDS}
`;

// ---- Tipos manuais ----

export interface BridalAssistantCandidate {
  memberId: string;
  displayName: string;
  available: boolean;
  reason: string | null;
  current: boolean;
}

export interface BridalUserError {
  code: string;
  message: string;
  field?: string | null;
}

export interface BridalMemberServiceData {
  id: string;
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  purpose: string;
}

export interface BridalMemberData {
  id: string;
  clientId: string;
  clientName: string;
  clientPhone: string | null;
  role: string;
  relationLabel: string | null;
  coveredByContract: boolean;
  hasClosedComanda: boolean;
  /** Serviços do evento sem agendamento ativo no grupo (261124-n98). */
  unscheduledServiceIds: string[];
  services: BridalMemberServiceData[];
}

export interface BridalAppointmentData {
  id: string;
  groupMemberId: string | null;
  clientName: string;
  serviceName: string;
  professionalId: string;
  professionalName: string;
  startsAt: string;
  endsAt: string;
  status: string;
  purpose: string | null;
  covered: boolean;
  comandaId: string | null;
  comandaStatus: string | null;
}

export interface BridalGroupData {
  id: string;
  name: string;
  eventDate: string;
  readyBy: string | null;
  companionsReadyBy: string | null;
  locationKind: string;
  locationAddress: string | null;
  locationName: string | null;
  eventKind: 'noiva' | 'debutante';
  responsibleClientId: string | null;
  responsibleName: string | null;
  /** HH:MM; separado de "pronta até". */
  eventTime: string | null;
  travelMinutesBefore: number;
  travelMinutesAfter: number;
  status: string;
  notes: string | null;
  cancelReason: string | null;
  contractId: string | null;
  contractCode: string | null;
  contractStatus: string | null;
  /** Evento dispensado de contrato no sistema (papel/avulso). */
  contractNotRequired: boolean;
  contractNotRequiredReason: string | null;
  packageId: string | null;
  packageName: string | null;
  appointmentCount: number;
  /** Serviços do evento sem agendar; 0 enquanto a agenda do evento não foi montada (261124-n98). */
  unscheduledServiceCount: number;
  /** Pacote exige assistente e o grupo é elegível (noiva, estúdio, ativo). */
  assistantRequired: boolean;
  /** Elegível, sem assistente, evento hoje/futuro e comanda do evento aberta. */
  assistantPending: boolean;
  assistantMemberId: string | null;
  assistantName: string | null;
  /** Só ADMIN/MANAGER recebem o valor (ex.: "220.00"). */
  assistantDailyRate: string | null;
  createdAt: string;
  members: BridalMemberData[];
  /** Só vem no detalhe (BridalGroupFields). */
  appointments?: BridalAppointmentData[];
}

export interface BridalGroupsResult {
  bridalGroups: BridalGroupData[];
}
export interface BridalGroupResult {
  bridalGroup: BridalGroupData | null;
}

export interface BridalGroupPayload {
  group: BridalGroupData | null;
  warning?: string | null;
  errors: BridalUserError[];
}

export interface BridalMemberServiceInput {
  serviceId: string;
  purpose?: string;
}

export interface BridalPersonInput {
  clientId?: string;
  newClient?: {
    fullName: string;
    phone?: string;
    phone2?: string;
    phone3?: string;
    cpf?: string;
    rg?: string;
    email?: string;
    address?: string;
    postalCode?: string;
  };
  relationLabel?: string;
  coveredByContract?: boolean;
  services?: BridalMemberServiceInput[];
}

export interface BridalGroupFieldsInput {
  name: string;
  eventDate: string;
  readyBy?: string | null;
  companionsReadyBy?: string | null;
  locationKind?: string;
  locationAddress?: string | null;
  locationName?: string | null;
  eventKind?: 'noiva' | 'debutante';
  /** update: omitido = mantém; null = remove */
  responsibleClientId?: string | null;
  newResponsible?: { fullName: string; phone?: string };
  eventTime?: string | null;
  travelMinutesBefore?: number;
  travelMinutesAfter?: number;
  notes?: string | null;
  /** omitido = mantém; null = sem pacote */
  packageId?: string | null;
  /** Contrato fora do sistema; omitido no update = mantém */
  contractNotRequired?: boolean;
  /** Motivo da dispensa; cai junto quando a dispensa é desmarcada */
  contractNotRequiredReason?: string | null;
}

export interface CreateBridalGroupInput {
  group: BridalGroupFieldsInput;
  bride: BridalPersonInput;
  companions?: BridalPersonInput[];
}

export interface BridalScheduleItemInput {
  groupMemberId: string;
  serviceId: string;
  professionalId: string;
  startsAt: string;
  endsAt: string;
  purpose?: string;
}

export interface BridalDepositInput {
  groupMemberId: string;
  amount: string;
  method: string;
}

export interface DeleteBridalGroupPermanentlyResult {
  deleteBridalGroupPermanently: {
    deletedId: string | null;
    errors: BridalUserError[];
  };
}
