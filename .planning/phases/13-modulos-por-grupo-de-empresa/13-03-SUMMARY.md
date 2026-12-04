---
phase: 13-modulos-por-grupo-de-empresa
plan: 03
subsystem: auth
tags: [authz, modules, access-resolve, permission-guard, rls]
requires: [13-01, 13-02]
provides:
  - resolveAccess com enabledModules obrigatório (poda de itens e permissões, inclusive ADMIN)
  - checkAccess/guard com reason MODULE_DISABLED (ACCESS_DENIED, prefixo FORBIDDEN:)
  - loadEnabledModulesTx / assertModuleEnabledTx
affects: [13-04, 13-05, 13-06, 13-08]
tech-stack:
  added: []
  patterns: [módulos lidos na mesma transação tenant, sem cache entre requisições, fail-closed]
key-files:
  created:
    - apps/backend/src/authz/modules/module-load.ts
    - apps/backend/src/authz/modules/module-load.spec.ts
  modified:
    - apps/backend/src/authz/access/access-resolve.ts
    - apps/backend/src/authz/access/access-resolve.spec.ts
    - apps/backend/src/authz/guards/permission.guard.ts
    - apps/backend/src/authz/access/access.service.ts
    - apps/backend/src/authz/access/access.service.spec.ts
    - apps/backend/src/authz/access/access-admin.service.ts
    - apps/backend/src/authz/access/access-admin-rules.spec.ts
    - apps/backend/src/bridal/timeline/timeline-guard.ts
    - apps/backend/src/commercial/commercial-access.spec.ts
key-decisions:
  - "Módulos efetivos lidos uma vez por requisição/chamada (loadTx, loadAccessManyTx), sem cache entre requisições (D-19)"
  - "Erro ao ler módulos propaga: nunca vira 'tudo ligado'"
requirements-completed: [MOD-03, MOD-04]
duration: retomada
completed: 2026-12-03
---

# Phase 13 Plan 03: Corte por módulo no cálculo de acesso Summary

`resolveAccess` recebe `enabledModules` e retira itens e permissões de módulos desligados para todos os papéis (inclusive ADMIN); o guard recusa com `ACCESS_DENIED`/`MODULE_DISABLED`; `AccessService` carrega os módulos efetivos na mesma transação do membro.

## Tarefas

1. Poda por módulo em resolveAccess e checkAccess — commit `029b84e`
2. Carga dos módulos por requisição e chamadores — commit `741755a`

## Verificação

- `tsc --noEmit` limpo
- jest `src/authz`, `commercial-access.spec.ts`, `src/bridal`: 21 suítes, 315 testes verdes
- integração `phase10-`: 8 suítes, 51 testes verdes (sem regressão com todos os módulos ligados)

## Deviations from Plan

None - plano executado como escrito (trabalho retomado de sessão interrompida, revisado e commitado).

## Self-Check: PASSED
