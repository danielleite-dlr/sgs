---
phase: 13-modulos-por-grupo-de-empresa
plan: 04
subsystem: auth
tags: [authz, modules, my-access, access-admin, frontend]
requires: [13-03]
provides:
  - module-inventory.spec (toda operação protegida é do Núcleo ou de um módulo)
  - access-inventory.helpers.ts (collectOperations compartilhado, com as permissões exigidas)
  - phase13-module-guard (corte por módulo para ADMIN e MANAGER, religar imediato)
  - MyAccess.enabledModules e myAccess sem itens de módulo desligado
  - Perfis de acesso escondendo/recusando itens de módulo desligado (MODULE_DISABLED)
  - frontend: MODULE_IDS/ModuleId, moduleEnabledIn, useModuleEnabled, accessWithout(off, all, modules)
affects: [13-09, 13-10, 13-11]
key-files:
  created:
    - apps/backend/src/authz/access/access-inventory.helpers.ts
    - apps/backend/src/authz/modules/module-inventory.spec.ts
    - apps/backend/test/integration/phase13-module-guard.e2e.spec.ts
    - apps/frontend/src/features/access/modules.ts
  modified:
    - apps/backend/src/authz/access/access-inventory.spec.ts
    - apps/backend/src/graphql/schema/access.graphql
    - apps/backend/src/authz/access/access.resolver.ts
    - apps/backend/src/authz/access/access-admin.service.ts
    - apps/frontend/src/features/access/access.api.ts
    - apps/frontend/src/features/access/access-hooks.ts
    - apps/frontend/src/features/access/__tests__/access-fixture.ts
    - apps/frontend/src/features/access/__tests__/access-hooks.test.ts
key-decisions:
  - "Ajustes de itens de módulo desligado ficam no banco e voltam ao religar; só saem da tela e da contagem (D-03)"
  - "resetMemberAccess continua apagando todos os ajustes da pessoa, inclusive os de módulo desligado (comportamento da fase 10)"
  - "Frontend trata acesso sem enabledModules (persistido antes da fase) como tudo ligado; a API protege"
requirements-completed: [MOD-05, MOD-11, MOD-14]
completed: 2026-12-05
---

# Phase 13 Plan 04: Provar e expor o corte por módulo Summary

O inventário garante que nenhuma operação escapa do corte; a integração prova que a API recusa módulo desligado para ADMIN e MANAGER sem deslogar; `myAccess` expõe `enabledModules` e omite itens desligados; o frontend ganhou `useModuleEnabled`.

## Tarefas

1. Inventário de módulos e suíte de guard por módulo — commit `50f34b7`
2. myAccess com enabledModules e Perfis sem itens de módulo desligado — commit `34a6d03`
3. Camada de acesso do frontend — commit `966776f`

## Verificação

- lint backend/frontend e `pnpm -r typecheck` limpos
- jest unitário: 82 suítes, 991 testes verdes (inclui `module-inventory.spec`)
- integração `phase13-module-guard`, `phase10-access-guard`, `phase10-access-admin`: 30 testes verdes
- vitest `src/features/access`: 34 verdes; vitest completo só com as 3 falhas de estilo antigas do Comercial (ver 13-08-SUMMARY)
- codegen SDL ok, `apps/frontend/src/gql` inexistente

## Deviations from Plan

- `collectOperations` extraído para `access-inventory.helpers.ts` e passou a guardar as permissões exigidas (o plano previa essa opção).
- `prettier --write` reformatou `access-admin.service.ts` e `access.resolver.ts` inteiros (estavam fora do formato); sem mudança de comportamento.

## Self-Check: PASSED
