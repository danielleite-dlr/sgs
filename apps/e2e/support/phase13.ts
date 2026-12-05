import { API_URL, expectNoUserErrors, gql } from './graphql';
import { apiLogin } from './seed-state';

// Fase 13 — módulos por grupo de empresa: helpers via API do platform admin.

export const PLATFORM_EMAIL = 'e2e-platform@example.com';
export const PLATFORM_PASSWORD = 'E2ePlatform#2026';

export const MODULE_IDS = [
  'comanda',
  'financeiro',
  'comissoes',
  'produtos',
  'pacotes',
  'eventos',
  'contratos',
  'comercial',
] as const;

/** Login do platform admin do seed via API. */
export async function platformToken(): Promise<string> {
  return apiLogin(PLATFORM_EMAIL, PLATFORM_PASSWORD);
}

/** Exceção de módulo da empresa; `enabled` null volta ao padrão do grupo. */
export async function setOrgModuleViaApi(
  token: string,
  organizationId: string,
  moduleId: string,
  enabled: boolean | null,
): Promise<void> {
  const data = await gql<{ adminSetOrganizationModule: { errors: never[] } }>(
    `mutation($input: AdminSetOrganizationModuleInput!) {
      adminSetOrganizationModule(input: $input) { errors { code message } }
    }`,
    { input: { organizationId, moduleId, enabled } },
    { token },
  );
  expectNoUserErrors(data.adminSetOrganizationModule, `adminSetOrganizationModule ${moduleId}`);
}

/** Remove todas as exceções da empresa (os 8 módulos voltam ao padrão do grupo). */
export async function clearOrgModulesViaApi(token: string, organizationId: string): Promise<void> {
  // Ligar na ordem do catálogo respeita as dependências (base antes do dependente).
  for (const id of MODULE_IDS) await setOrgModuleViaApi(token, organizationId, id, null);
}

/** Chamada GraphQL que devolve `errors` em vez de lançar (para conferir recusas). */
export async function gqlRaw(
  query: string,
  token: string,
): Promise<{ data?: unknown; errors?: { message: string; extensions?: Record<string, unknown> }[] }> {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ query }),
  });
  return (await res.json()) as {
    data?: unknown;
    errors?: { message: string; extensions?: Record<string, unknown> }[];
  };
}
