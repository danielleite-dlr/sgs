import { gql } from '@apollo/client';

/** Todos os campos do tipo `Comanda` (SDL em backend/src/graphql/schema/comandas.graphql). */
export const COMANDA_FIELDS = gql`
  fragment ComandaFields on Comanda {
    id
    code
    status
    clientId
    client {
      id
      fullName
      phone
    }
    openedAt
    closedAt
    serviceAt
    closeCycle
    subtotal
    total
    covered
    owed
    paid
    remaining
    change
    canClose
    closeError
    clientCreditBalance
    appointmentIds
    hasCommissionWarnings
    discount {
      type
      value
      amount
      reason
      grantedById
      grantedByName
      grantedAt
    }
    discountHistory {
      id
      action
      type
      value
      amount
      reason
      actorId
      actorName
      createdAt
    }
    items {
      id
      kind
      serviceId
      productId
      packageId
      appointmentId
      serviceVariantId
      professionalId
      professional {
        id
        displayName
      }
      name
      quantity
      listUnitPrice
      unitPrice
      total
      discountAmount
      contractId
      contractCode
      includedInEvent
      linkableContractId
      linkableContractCode
    }
    payments {
      id
      method
      amount
      paidAt
      memberId
    }
    commissions {
      id
      comandaItemId
      memberId
      memberName
      itemName
      kind
      cycle
      baseAmount
      chargedAmount
      calculatedAmount
      noRule
      reversed
    }
  }
`;

export const ComandaQuery = gql`
  ${COMANDA_FIELDS}
  query Comanda($id: UUID!) {
    comanda(id: $id) {
      ...ComandaFields
    }
  }
`;

export const ComandasQuery = gql`
  ${COMANDA_FIELDS}
  query Comandas($from: String!, $to: String!, $status: String, $clientId: UUID) {
    comandas(from: $from, to: $to, status: $status, clientId: $clientId) {
      ...ComandaFields
    }
  }
`;

export const OpenWalkInComandaMutation = gql`
  ${COMANDA_FIELDS}
  mutation OpenWalkInComanda($input: OpenWalkInComandaInput!) {
    openWalkInComanda(input: $input) {
      comanda {
        ...ComandaFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const AddComandaItemMutation = gql`
  ${COMANDA_FIELDS}
  mutation AddComandaItem($input: AddComandaItemInput!) {
    addComandaItem(input: $input) {
      comanda {
        ...ComandaFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const LinkComandaItemToContractMutation = gql`
  ${COMANDA_FIELDS}
  mutation LinkComandaItemToContract($comandaId: UUID!, $itemId: UUID!) {
    linkComandaItemToContract(comandaId: $comandaId, itemId: $itemId) {
      comanda {
        ...ComandaFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const RemoveComandaItemMutation = gql`
  ${COMANDA_FIELDS}
  mutation RemoveComandaItem($comandaId: UUID!, $itemId: UUID!) {
    removeComandaItem(comandaId: $comandaId, itemId: $itemId) {
      comanda {
        ...ComandaFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const AddComandaPackageMutation = gql`
  ${COMANDA_FIELDS}
  mutation AddComandaPackage($input: AddComandaPackageInput!) {
    addComandaPackage(input: $input) {
      comanda {
        ...ComandaFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const AddComandaPaymentMutation = gql`
  ${COMANDA_FIELDS}
  mutation AddComandaPayment($input: AddComandaPaymentInput!) {
    addComandaPayment(input: $input) {
      comanda {
        ...ComandaFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const RemoveComandaPaymentMutation = gql`
  ${COMANDA_FIELDS}
  mutation RemoveComandaPayment($comandaId: UUID!, $paymentId: UUID!) {
    removeComandaPayment(comandaId: $comandaId, paymentId: $paymentId) {
      comanda {
        ...ComandaFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const CloseComandaMutation = gql`
  ${COMANDA_FIELDS}
  mutation CloseComanda($id: UUID!, $closedOn: String) {
    closeComanda(id: $id, closedOn: $closedOn) {
      comanda {
        ...ComandaFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const ReopenComandaMutation = gql`
  ${COMANDA_FIELDS}
  mutation ReopenComanda($input: ReopenComandaInput!) {
    reopenComanda(input: $input) {
      comanda {
        ...ComandaFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const DeleteComandaMutation = gql`
  ${COMANDA_FIELDS}
  mutation DeleteComanda($input: DeleteComandaInput!) {
    deleteComanda(input: $input) {
      comanda {
        ...ComandaFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const SetComandaDiscountMutation = gql`
  ${COMANDA_FIELDS}
  mutation SetComandaDiscount($input: SetComandaDiscountInput!) {
    setComandaDiscount(input: $input) {
      comanda {
        ...ComandaFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

export const RemoveComandaDiscountMutation = gql`
  ${COMANDA_FIELDS}
  mutation RemoveComandaDiscount($input: RemoveComandaDiscountInput!) {
    removeComandaDiscount(input: $input) {
      comanda {
        ...ComandaFields
      }
      errors {
        code
        message
        field
      }
    }
  }
`;

// ---- TypeScript response shapes ----

export interface ComandaItemData {
  id: string;
  kind: string;
  serviceId: string | null;
  productId: string | null;
  packageId: string | null;
  appointmentId: string | null;
  serviceVariantId: string | null;
  professionalId: string;
  professional: { id: string; displayName: string };
  name: string;
  quantity: number;
  listUnitPrice: string;
  unitPrice: string;
  total: string;
  /** Parcela do desconto da comanda neste item (fase 12.1); total já vem líquido. */
  discountAmount: string;
  contractId?: string | null;
  contractCode?: string | null;
  /** Teste incluso no pacote: cobrado na comanda do evento (261108-n2o). */
  includedInEvent?: boolean;
  /** Teste de noiva sem cobertura que pode ser ligado ao contrato do grupo (261117-i6j). */
  linkableContractId?: string | null;
  linkableContractCode?: string | null;
}

export interface ComandaPaymentData {
  id: string;
  method: string;
  amount: string;
  paidAt: string;
  memberId: string | null;
}

export interface ComandaCommissionData {
  id: string;
  comandaItemId: string;
  memberId: string;
  memberName: string;
  itemName: string;
  kind: string;
  cycle: number;
  baseAmount: string;
  chargedAmount: string;
  calculatedAmount: string;
  noRule: boolean;
  reversed: boolean;
}

/** Desconto vigente da comanda (fase 12.1, D-04/D-05). */
export interface ComandaDiscountData {
  type: string;
  value: string;
  amount: string;
  reason: string;
  grantedById: string | null;
  grantedByName: string | null;
  grantedAt: string;
}

/** Evento do histórico do desconto: granted | changed | removed (mais recente primeiro). */
export interface ComandaDiscountEventData {
  id: string;
  action: string;
  type: string | null;
  value: string | null;
  amount: string;
  reason: string;
  actorId: string | null;
  actorName: string | null;
  createdAt: string;
}

export interface ComandaData {
  id: string;
  code: string;
  status: string;
  clientId: string;
  client: { id: string; fullName: string; phone: string | null };
  openedAt: string;
  closedAt: string | null;
  /** Início do primeiro atendimento da comanda; padrão da data de fechamento (261124-k9b). */
  serviceAt: string | null;
  closeCycle: number;
  /** Total antes do desconto (fase 12.1); igual ao total quando não há desconto. */
  subtotal: string;
  total: string;
  /** Parte coberta por contrato de noiva (D-08). */
  covered: string;
  /** Valor a pagar = total - covered; remaining/change/canClose são sobre ele. */
  owed: string;
  paid: string;
  remaining: string;
  change: string;
  canClose: boolean;
  closeError: string | null;
  clientCreditBalance: string;
  appointmentIds: string[];
  hasCommissionWarnings: boolean;
  discount: ComandaDiscountData | null;
  discountHistory: ComandaDiscountEventData[];
  items: ComandaItemData[];
  payments: ComandaPaymentData[];
  commissions: ComandaCommissionData[];
}

export interface ComandaUserError {
  code: string;
  message: string;
  field?: string | null;
}

export interface ComandaPayloadResult {
  comanda: ComandaData | null;
  errors: ComandaUserError[];
}

export interface ComandaQueryResult {
  comanda: ComandaData | null;
}
export interface ComandasQueryResult {
  comandas: ComandaData[];
}
export interface OpenWalkInComandaResult {
  openWalkInComanda: ComandaPayloadResult;
}
export interface AddComandaItemResult {
  addComandaItem: ComandaPayloadResult;
}
export interface LinkComandaItemToContractResult {
  linkComandaItemToContract: ComandaPayloadResult;
}
export interface RemoveComandaItemResult {
  removeComandaItem: ComandaPayloadResult;
}
export interface AddComandaPackageResult {
  addComandaPackage: ComandaPayloadResult;
}
export interface AddComandaPaymentResult {
  addComandaPayment: ComandaPayloadResult;
}
export interface RemoveComandaPaymentResult {
  removeComandaPayment: ComandaPayloadResult;
}
export interface CloseComandaResult {
  closeComanda: ComandaPayloadResult;
}
export interface ReopenComandaResult {
  reopenComanda: ComandaPayloadResult;
}
export interface DeleteComandaResult {
  deleteComanda: ComandaPayloadResult;
}
export interface SetComandaDiscountResult {
  setComandaDiscount: ComandaPayloadResult;
}
export interface RemoveComandaDiscountResult {
  removeComandaDiscount: ComandaPayloadResult;
}
