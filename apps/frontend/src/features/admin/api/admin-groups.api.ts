import { gql, useLazyQuery, useMutation, useQuery } from '@apollo/client';
import type { UserError } from '@/features/auth/types';
import type { AdminClient } from './admin.api';

/** Módulo que pode ser ligado/desligado (fase 13). Rótulos vêm do servidor. */
export interface AdminModule {
  id: string;
  label: string;
  requires: string[];
}

export interface AdminGroup {
  id: string;
  name: string;
  enabledModules: string[];
  orgCount: number;
}

export interface AdminModuleCascade {
  moduleId: string;
  because: string;
}

export interface AdminModulePreview {
  affectedOrgCount: number;
  turningOff: string[];
  turningOn: string[];
  cascaded: AdminModuleCascade[];
  hidden: { organizationId: string; tradeName: string; message: string }[];
  hiddenMoreCount: number;
  dependencyError: string | null;
}

export type AdminModuleScope = 'GROUP' | 'ORGANIZATION';

export interface AdminModuleChangePreviewInput {
  scope: AdminModuleScope;
  groupId?: string | null;
  organizationId?: string | null;
  enabledModules: string[];
}

export interface AdminGroupPayload {
  group: AdminGroup | null;
  cascaded: AdminModuleCascade[];
  errors: UserError[];
}

export interface AdminOrganizationModulesPayload {
  client: AdminClient | null;
  cascaded: AdminModuleCascade[];
  errors: UserError[];
}

const GROUP_FIELDS = `
  id
  name
  enabledModules
  orgCount
`;

export const AdminModulesQuery = gql`
  query AdminModules {
    adminModules { id label requires }
  }
`;

export const AdminGroupsQuery = gql`
  query AdminGroups {
    adminGroups { ${GROUP_FIELDS} }
  }
`;

export const AdminModuleChangePreviewQuery = gql`
  query AdminModuleChangePreview($input: AdminModuleChangePreviewInput!) {
    adminModuleChangePreview(input: $input) {
      affectedOrgCount
      turningOff
      turningOn
      cascaded { moduleId because }
      hidden { organizationId tradeName message }
      hiddenMoreCount
      dependencyError
    }
  }
`;

export const AdminCreateGroupMutation = gql`
  mutation AdminCreateGroup($input: AdminCreateGroupInput!) {
    adminCreateGroup(input: $input) {
      group { ${GROUP_FIELDS} }
      cascaded { moduleId because }
      errors { code message field }
    }
  }
`;

export const AdminUpdateGroupMutation = gql`
  mutation AdminUpdateGroup($input: AdminUpdateGroupInput!) {
    adminUpdateGroup(input: $input) {
      group { ${GROUP_FIELDS} }
      cascaded { moduleId because }
      errors { code message field }
    }
  }
`;

export const AdminDeleteGroupMutation = gql`
  mutation AdminDeleteGroup($groupId: UUID!) {
    adminDeleteGroup(groupId: $groupId) {
      deleted
      errors { code message field }
    }
  }
`;

const ORG_MODULES_RESULT = `
  client { organizationId groupId groupName effectiveModules moduleExceptions { moduleId enabled } }
  cascaded { moduleId because }
  errors { code message field }
`;

export const AdminSetOrganizationGroupMutation = gql`
  mutation AdminSetOrganizationGroup($input: AdminSetOrganizationGroupInput!) {
    adminSetOrganizationGroup(input: $input) { ${ORG_MODULES_RESULT} }
  }
`;

export const AdminSetOrganizationModuleMutation = gql`
  mutation AdminSetOrganizationModule($input: AdminSetOrganizationModuleInput!) {
    adminSetOrganizationModule(input: $input) { ${ORG_MODULES_RESULT} }
  }
`;

/** Toda escrita de módulos muda a lista de clientes e a contagem dos grupos. */
const REFETCH = ['AdminClients', 'AdminGroups'];

export const useAdminModulesQuery = () =>
  useQuery<{ adminModules: AdminModule[] }>(AdminModulesQuery);

export const useAdminGroupsQuery = () =>
  useQuery<{ adminGroups: AdminGroup[] }>(AdminGroupsQuery);

export const useAdminModuleChangePreviewLazyQuery = () =>
  useLazyQuery<
    { adminModuleChangePreview: AdminModulePreview },
    { input: AdminModuleChangePreviewInput }
  >(AdminModuleChangePreviewQuery, { fetchPolicy: 'network-only' });

export const useAdminCreateGroupMutation = () =>
  useMutation<{ adminCreateGroup: AdminGroupPayload }>(AdminCreateGroupMutation, {
    refetchQueries: REFETCH,
  });

export const useAdminUpdateGroupMutation = () =>
  useMutation<{ adminUpdateGroup: AdminGroupPayload }>(AdminUpdateGroupMutation, {
    refetchQueries: REFETCH,
  });

export const useAdminDeleteGroupMutation = () =>
  useMutation<{ adminDeleteGroup: { deleted: boolean; errors: UserError[] } }>(
    AdminDeleteGroupMutation,
    { refetchQueries: REFETCH },
  );

export const useAdminSetOrganizationGroupMutation = () =>
  useMutation<{ adminSetOrganizationGroup: AdminOrganizationModulesPayload }>(
    AdminSetOrganizationGroupMutation,
    { refetchQueries: REFETCH },
  );

export const useAdminSetOrganizationModuleMutation = () =>
  useMutation<{ adminSetOrganizationModule: AdminOrganizationModulesPayload }>(
    AdminSetOrganizationModuleMutation,
    { refetchQueries: REFETCH },
  );
