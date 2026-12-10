---
quick_id: 261209-log
type: quick
files_modified:
  - apps/backend/prisma/schema.prisma
  - apps/backend/prisma/migrations/20261209120000_platform_log/migration.sql
  - apps/backend/src/observability/platform-log.service.ts
  - apps/backend/src/observability/platform-log.classify.ts
  - apps/backend/src/observability/platform-log.classify.spec.ts
  - apps/backend/src/observability/platform-log.redact.ts
  - apps/backend/src/observability/platform-log.redact.spec.ts
  - apps/backend/src/observability/client-error.controller.ts
  - apps/backend/src/observability/http-exception.filter.ts
  - apps/backend/src/observability/platform-log.retention.ts
  - apps/backend/src/observability/observability.module.ts
  - apps/backend/src/graphql/graphql.module.ts
  - apps/backend/src/auth/auth.service.ts
  - apps/backend/src/appointments/appointments.service.ts
  - apps/backend/src/comandas/comandas.service.ts
  - apps/backend/src/catalog/services/services.service.ts
  - apps/backend/src/admin/admin-logs.service.ts
  - apps/backend/src/admin/admin.resolver.ts
  - apps/backend/src/graphql/schema/admin.graphql
  - apps/frontend/src/features/admin/pages/AdminPage.tsx
  - apps/frontend/src/features/admin/components/AdminLogsTab.tsx
  - apps/frontend/src/features/admin/api/admin-logs.api.ts
  - apps/frontend/src/features/admin/lib/log-format.ts
  - apps/frontend/src/lib/error-reporter.ts
  - apps/frontend/src/components/AppErrorBoundary.tsx
---

# Quick 261209-log: Tela de logs no painel de plataforma

Pedido (09/12): no admin do SGS, uma tela para observar as atividades e os possíveis erros.

Decidido com o Daniel:
- **Quem vê**: só platform admin, aba nova no `/admin`, todos os salões com filtro por salão.
- **Erros**: exceções do backend **e** quebras na tela (frontend).
- **Atividades**: ampliar a auditoria para o essencial que falta.

## Situação encontrada
- `audit_log` já existe: append-only (UPDATE/DELETE revogados de `sgs_app`), RLS forçada,
  gravada de ~12 lugares com 22 tipos de ação — e **nenhuma tela lê**.
- A cobertura é só do que é sensível (contratos, crédito, acessos, módulos, noivas). Faltam
  agendamento, pagamento e preço.
- Erro não é guardado em lugar nenhum: sem `formatError`, sem exception filter, sem Sentry.
  Exceção vai para o stdout do container e se perde no deploy seguinte.
- Ler entre salões tem padrão pronto: função `SECURITY DEFINER` que confere `is_platform_admin`
  por dentro (`admin_list_clients`). Obrigatório para `audit_log`, que tem RLS forçada.
- Tabelas de plataforma (`users`, `company_groups`) não têm RLS — a tabela nova segue isso.

## Tarefa 1 — tabela `platform_log` e migration
- Colunas: `kind` (`server_error` | `client_error` | `auth`), `created_at`, `organization_id?`,
  `user_id?`, `actor_email?`, `code?`, `operation?`, `message`, `stack?`, `request_id?`,
  `url?`, `user_agent?`, `metadata jsonb`.
- Sem RLS (é tabela de plataforma, não de salão); leitura só pelo resolver do admin.
- Índices: `(created_at desc)`, `(kind, created_at desc)`, `(organization_id, created_at desc)`.
- `auth` fica aqui, e não no `audit_log`: no login o usuário ainda não tem salão escolhido
  (`issueSession` devolve uma lista de memberships) e `audit_log.organization_id` é NOT NULL.
  Login falho então nem teria org.
- verify: migration aplica e a integração grava/lê.

## Tarefa 2 — captura (nada pode derrubar a requisição)
- `platform-log.redact.ts`: **nunca** guardar senha, token, nem dado de cliente. Guarda nome da
  operação, código, mensagem e stack truncados; variáveis do GraphQL não vão para o log, só a
  lista de chaves, com valor redigido. verify: spec.
- `platform-log.classify.ts`: erro esperado não é erro. Ficam fora `GRAPHQL_VALIDATION_FAILED`,
  `BAD_USER_INPUT`, `UNAUTHENTICATED`, `FORBIDDEN`, `INTROSPECTION_DISABLED` e as
  `UserError` dos payloads (que nem chegam como erro GraphQL). verify: spec.
- `platform-log.service.ts`: `record()` em `void` — engole o próprio erro e nunca estoura, para
  um log quebrado não virar erro de resposta.
- `formatError` no `graphql.module.ts` (via `useFactory` + inject) e `http-exception.filter.ts`
  para os controllers REST (status >= 500).
- `auth.service.ts`: login ok e login falho (`INVALID_CREDENTIALS`, `ACCOUNT_UNVERIFIED`,
  `ASSISTANT_NO_LOGIN`, `ORGANIZATION_SUSPENDED`) com `kind: 'auth'`. Guarda o e-mail tentado:
  é log de acesso do próprio sistema, proporcional e necessário.
- `client-error.controller.ts`: `POST /public/client-errors`, sem autenticação, com
  `@Throttle` e corpo limitado a campos fixos e tamanho máximo — rota pública não pode virar
  porta de abuso nem de injeção de log.
- `platform-log.retention.ts`: apaga o que passou de 90 dias (padrão dos schedulers que já
  existem). `audit_log` não entra: é ledger append-only de propósito.

## Tarefa 3 — ampliar a auditoria do essencial
- `appointment.create`, `appointment.cancel`, `appointment.move`, `appointment.duration`.
- `comanda.payment.add`, `comanda.payment.remove`, e conferir `comanda.close`.
- `service.price.update`.
- Sempre dentro da transação da operação (como o `recordAudit` já exige): auditoria faz
  ROLLBACK junto com o que ela audita.
- verify: integração conferindo a linha de `audit_log` de cada operação.

## Tarefa 4 — leitura no admin
- `admin_list_audit(p_admin_user_id, p_org, p_from, p_to, p_action, p_search, p_limit, p_offset)`
  `SECURITY DEFINER`, conferindo `is_platform_admin` por dentro e levantando 42501 se não for.
- `admin-logs.service.ts`: atividades pela função; `platform_log` por Prisma direto (sem RLS).
- `adminActivityLog` e `adminSystemLog` no `AdminResolver` (já sob `PlatformAdminGuard`),
  com total para a paginação.
- verify: integração — platform admin lê de vários salões; usuário comum recebe erro.

## Tarefa 5 — aba Logs no `/admin`
- Terceira aba ao lado de Clientes e Grupos, com duas visões: **Atividades** e **Sistema**.
- Filtros: salão, período, tipo/ação e busca; "carregar mais"; linha expansível com metadata
  e stack.
- `error-reporter.ts` + `AppErrorBoundary.tsx`: tela branca e `unhandledrejection` reportam ao
  endpoint público, com dedupe e teto por sessão para não inundar o log.
- verify: testes de componente (lista, filtro, expandir, vazio) e do reporter (dedupe, teto).
