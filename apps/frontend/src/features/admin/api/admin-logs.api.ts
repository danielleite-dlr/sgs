import { gql, useQuery } from '@apollo/client';

/** Quick 261209-log: leitura dos logs no painel de plataforma. */

export interface AdminActivityEntry {
  id: string;
  createdAt: string;
  organizationId: string | null;
  organizationName: string | null;
  actorMemberId: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string;
  reason: string | null;
  metadata: Record<string, unknown>;
}

export interface AdminSystemEntry {
  id: string;
  createdAt: string;
  kind: string;
  organizationId: string | null;
  organizationName: string | null;
  userId: string | null;
  actorEmail: string | null;
  code: string | null;
  operation: string | null;
  message: string;
  stack: string | null;
  requestId: string | null;
  url: string | null;
  userAgent: string | null;
  metadata: Record<string, unknown>;
}

export interface LogFilterVars {
  organizationId?: string | null;
  from?: string | null;
  to?: string | null;
  action?: string | null;
  kind?: string | null;
  search?: string | null;
  limit?: number;
  offset?: number;
}

export const AdminActivityLogQuery = gql`
  query AdminActivityLog($filter: AdminLogFilter) {
    adminActivityLog(filter: $filter) {
      total
      entries {
        id
        createdAt
        organizationId
        organizationName
        actorMemberId
        actorName
        action
        entityType
        entityId
        reason
        metadata
      }
    }
  }
`;

export const AdminSystemLogQuery = gql`
  query AdminSystemLog($filter: AdminSystemLogFilter) {
    adminSystemLog(filter: $filter) {
      total
      entries {
        id
        createdAt
        kind
        organizationId
        organizationName
        userId
        actorEmail
        code
        operation
        message
        stack
        requestId
        url
        userAgent
        metadata
      }
    }
  }
`;

export const AdminActivityActionsQuery = gql`
  query AdminActivityActions {
    adminActivityActions
  }
`;

interface ActivityResult {
  adminActivityLog: { total: number; entries: AdminActivityEntry[] };
}
interface SystemResult {
  adminSystemLog: { total: number; entries: AdminSystemEntry[] };
}

export function useAdminActivityLogQuery(filter: LogFilterVars) {
  return useQuery<ActivityResult>(AdminActivityLogQuery, {
    variables: { filter },
    fetchPolicy: 'cache-and-network',
  });
}

export function useAdminSystemLogQuery(filter: LogFilterVars) {
  return useQuery<SystemResult>(AdminSystemLogQuery, {
    variables: { filter },
    fetchPolicy: 'cache-and-network',
  });
}

export function useAdminActivityActionsQuery() {
  return useQuery<{ adminActivityActions: string[] }>(AdminActivityActionsQuery);
}
