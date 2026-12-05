---
phase: 13-modulos-por-grupo-de-empresa
plan: 08
subsystem: admin
tags: [admin, modules, company-groups, audit, graphql]
requires: [13-01, 13-02]
provides:
  - AdminGroupsService (grupos, exceções, troca de grupo, pré-visualização, auditoria)
  - hiddenDataMessage / HIDDEN_METRICS (frase do que fica oculto)
  - SDL adminModules, adminGroups, adminModuleChangePreview e mutations de grupo/exceção
  - AdminClient com groupId, groupName, effectiveModules, moduleExceptions
  - adminCreateClient com groupId obrigatório
affects: [13-12, 13-13, 13-14]
key-files:
  created:
    - apps/backend/src/admin/admin-groups.service.ts
    - apps/backend/src/admin/admin-groups.service.spec.ts
    - apps/backend/src/admin/admin-module-text.ts
    - apps/backend/src/admin/admin-module-text.spec.ts
    - apps/backend/test/integration/phase13-admin-groups.e2e.spec.ts
  modified:
    - apps/backend/src/admin/admin.service.ts
    - apps/backend/src/admin/admin.resolver.ts
    - apps/backend/src/admin/admin.module.ts
    - apps/backend/src/graphql/schema/admin.graphql
    - apps/e2e/tests/seed.setup.ts
    - apps/backend/src/catalog/notifications/notification-visibility.spec.ts
    - apps/backend/test/integration/phase13-rls-modules.e2e.spec.ts
key-decisions:
  - "Só o master cria, renomeia, muda módulos e exclui grupo; qualquer admin abre exceção e troca empresa de grupo (D-14)"
  - "segment fica @deprecated e ignorado no SDL até o 13-12 remover junto com o frontend"
  - "Decisão provisória 4 — auditoria = 1 linha de audit_log por empresa afetada (actorMemberId null, actorUserId no metadata) + log estruturado; sem tabela nova. CONFERIR COM A USUÁRIA NO CHECKPOINT DE VERIFICAÇÃO (13-14)"
requirements-completed: [MOD-09, MOD-12, MOD-13, MOD-14]
completed: 2026-12-05
---

# Phase 13 Plan 08: API do admin para módulos Summary

O admin da plataforma configura grupos (master) e abre exceção por empresa pela API, com dependências na escrita, pré-visualização de "afeta N empresas" e do que fica oculto, grupo obrigatório no cadastro e trilha de auditoria por empresa.

## Tarefas

1. Frase do que fica oculto e serviço de grupos/exceções — commit `9fb8f71`
2. SDL, resolver, grupo no cadastro de cliente e integração — commit `524f17d`
3. Correção de specs da fase quebrados — commit `285c182`

## Verificação

- `tsc --noEmit` (todos os pacotes) limpo; lint backend e frontend limpos
- jest `src/admin`: 2 suítes, 13 testes verdes; jest unitário completo: 82 suítes, 991 testes verdes
- integração `phase13-admin-groups` (10) e `phase10-access-admin` (11) verdes
- vitest: 1342 verdes, 3 falhas de estilo já existentes antes da fase (ver abaixo)

## Deviations from Plan

1. **[Regra 1 - Bug] `notification-visibility.spec.ts` não compilava desde o 13-03** (faltavam `moduleDisabled` e `enabledModules` no `ResolvedAccess` de teste). Corrigido no fixture.
2. **[Regra 1 - Lint] `any` em `phase13-rls-modules.e2e.spec.ts` (13-02)** trocado por `Prisma.TransactionClient`.
3. **Limpeza da suíte de integração**: o `afterAll` apagava usuários antes dos `refresh_tokens` (FK). Passou a apagar os tokens primeiro.
4. `phase10-access-admin.e2e.spec.ts` não chama `adminCreateClient`; nada a mudar nele.

## Problemas fora do escopo (não corrigidos)

- vitest `src/styles/__tests__` (`sem-cor-antiga`, `contraste-valores`): 3 falhas em telas do Comercial vindas das tarefas rápidas (`WhatsAppExtensionPage`, `DealCard`, `PipelineBoard`, `DealSheet`, `CommercialDashboardPage`, `DealReminders`, `PipelineMetrics`, `RemindersPage`). Já existiam antes da fase 13.

## Self-Check: PASSED
