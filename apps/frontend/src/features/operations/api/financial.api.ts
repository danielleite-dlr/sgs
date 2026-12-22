import { gql } from "@apollo/client";

export const FinancialSummaryQuery = gql`
  query FinancialSummary($from: String!, $to: String!, $granularity: String!) {
    financialSummary(from: $from, to: $to, granularity: $granularity) {
      from
      to
      timezone
      granularity
      billedTotal
      contractBilledTotal
      receivedTotal
      closedComandas
      averageTicket
      commissionsTotal
      buckets {
        bucketStart
        billed
        received
        closedComandas
      }
      receivedByMethod {
        method
        total
      }
    }
  }
`;

export const CashMovementsQuery = gql`
  query CashMovements($from: String!, $to: String!) {
    cashMovements(from: $from, to: $to) {
      id
      kind
      method
      amount
      occurredAt
      comandaId
      comandaCode
      contractCode
      appointmentId
      clientName
      note
    }
  }
`;

export const CommissionRecordsQuery = gql`
  query CommissionRecords($from: String!, $to: String!, $memberId: UUID) {
    commissionRecords(from: $from, to: $to, memberId: $memberId) {
      id
      comandaId
      comandaCode
      comandaItemId
      memberId
      memberName
      kind
      cycle
      itemName
      baseAmount
      chargedAmount
      ruleKind
      ruleValue
      noRule
      calculatedAmount
      reversed
      calculatedAt
      clientName
      serviceDate
      bridalTrialIncluded
      trialDate
      reversesRecordId
      contractId
    }
  }
`;

export const CommissionTotalsQuery = gql`
  query CommissionTotals($from: String!, $to: String!, $memberId: UUID) {
    commissionTotals(from: $from, to: $to, memberId: $memberId) {
      memberId
      memberName
      memberPhone
      total
      records
      noRuleCount
      paidTotal
      openTotal
    }
  }
`;

// ─── 261222-cpg: pagamento de comissão à profissional ─────────────────────────

const COMMISSION_PAYMENT_FIELDS = `
  id
  memberId
  memberName
  amount
  paidOn
  method
  note
  reversesPaymentId
  reversed
  createdByName
  createdAt
`;

export const CommissionPaymentsQuery = gql`
  query CommissionPayments($from: String!, $to: String!, $memberId: UUID) {
    commissionPayments(from: $from, to: $to, memberId: $memberId) {
      ${COMMISSION_PAYMENT_FIELDS}
    }
  }
`;

export const RecordCommissionPaymentMutation = gql`
  mutation RecordCommissionPayment($input: RecordCommissionPaymentInput!) {
    recordCommissionPayment(input: $input) {
      payment { ${COMMISSION_PAYMENT_FIELDS} }
      errors { code message field }
    }
  }
`;

export const ReverseCommissionPaymentMutation = gql`
  mutation ReverseCommissionPayment($input: ReverseCommissionPaymentInput!) {
    reverseCommissionPayment(input: $input) {
      payment { ${COMMISSION_PAYMENT_FIELDS} }
      errors { code message field }
    }
  }
`;

export const ClientCreditBalancesQuery = gql`
  query ClientCreditBalances {
    clientCreditBalances {
      clientId
      clientName
      balance
    }
  }
`;

export const ClientCreditMovementsQuery = gql`
  query ClientCreditMovements($clientId: UUID!) {
    clientCreditMovements(clientId: $clientId) {
      id
      kind
      amount
      reason
      appointmentId
      comandaId
      createdAt
    }
  }
`;

export const AdjustClientCreditMutation = gql`
  mutation AdjustClientCredit($input: AdjustClientCreditInput!) {
    adjustClientCredit(input: $input) {
      balance
      errors {
        code
        message
        field
      }
    }
  }
`;

export interface FinancialBucket {
  bucketStart: string;
  billed: string;
  received: string;
  closedComandas: number;
}

export interface MethodTotal {
  method: string;
  total: string;
}

export interface FinancialSummary {
  from: string;
  to: string;
  timezone: string;
  granularity: string;
  billedTotal: string;
  contractBilledTotal: string;
  receivedTotal: string;
  closedComandas: number;
  averageTicket: string;
  commissionsTotal: string;
  buckets: FinancialBucket[];
  receivedByMethod: MethodTotal[];
}

export interface FinancialSummaryResult {
  financialSummary: FinancialSummary;
}

export interface CashMovementEntry {
  id: string;
  kind: string;
  method: string;
  amount: string;
  occurredAt: string;
  comandaId: string | null;
  comandaCode: string | null;
  contractCode: string | null;
  appointmentId: string | null;
  clientName: string | null;
  note: string | null;
}

export interface CashMovementsResult {
  cashMovements: CashMovementEntry[];
}

export interface CommissionRecordEntry {
  id: string;
  comandaId: string;
  comandaCode: string;
  comandaItemId: string;
  memberId: string;
  memberName: string;
  kind: string;
  cycle: number;
  itemName: string;
  baseAmount: string;
  chargedAmount: string;
  ruleKind: string | null;
  ruleValue: string | null;
  noRule: boolean;
  calculatedAmount: string;
  reversed: boolean;
  calculatedAt: string;
  clientName: string | null;
  /** Início do atendimento (ou abertura da comanda). */
  serviceDate: string;
  /** Teste de noiva incluso no contrato: faz parte do atendimento do dia da noiva. */
  bridalTrialIncluded: boolean;
  /** No item do dia da noiva com contrato: data do teste. */
  trialDate: string | null;
  reversesRecordId: string | null;
  contractId: string | null;
  /** Só no cliente: observação da linha montada por `reportRows`. */
  note?: string | null;
}

export interface CommissionRecordsResult {
  commissionRecords: CommissionRecordEntry[];
}

export interface CommissionMemberTotal {
  memberId: string;
  memberName: string;
  memberPhone: string | null;
  total: string;
  records: number;
  noRuleCount: number;
  /** 261222-cpg: pagamentos com data no período (estornos descontados). */
  paidTotal: string;
  /** total - paidTotal; negativo = pagou-se mais do que o período rendeu. */
  openTotal: string;
}

export interface CommissionPaymentEntry {
  id: string;
  memberId: string;
  memberName: string;
  /** Positivo = pagamento; negativo = estorno. */
  amount: string;
  paidOn: string;
  method: string;
  note: string | null;
  reversesPaymentId: string | null;
  reversed: boolean;
  createdByName: string | null;
  createdAt: string;
}

export interface CommissionPaymentsResult {
  commissionPayments: CommissionPaymentEntry[];
}

export interface CommissionPaymentPayloadResult {
  recordCommissionPayment?: {
    payment: CommissionPaymentEntry | null;
    errors: { code: string; message: string; field: string | null }[];
  };
  reverseCommissionPayment?: {
    payment: CommissionPaymentEntry | null;
    errors: { code: string; message: string; field: string | null }[];
  };
}

export interface CommissionTotalsResult {
  commissionTotals: CommissionMemberTotal[];
}

export interface ClientCreditBalance {
  clientId: string;
  clientName: string;
  balance: string;
}

export interface ClientCreditBalancesResult {
  clientCreditBalances: ClientCreditBalance[];
}

export interface ClientCreditMovementEntry {
  id: string;
  kind: string;
  amount: string;
  reason: string | null;
  appointmentId: string | null;
  comandaId: string | null;
  createdAt: string;
}

export interface ClientCreditMovementsResult {
  clientCreditMovements: ClientCreditMovementEntry[];
}

export interface AdjustClientCreditResult {
  adjustClientCredit: {
    balance: string | null;
    errors: { code: string; message: string; field?: string | null }[];
  };
}
