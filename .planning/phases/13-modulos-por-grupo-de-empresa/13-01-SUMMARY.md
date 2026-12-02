---
phase: 13-modulos-por-grupo-de-empresa
plan: 01
subsystem: authz
tags: [modules, authz, pure-domain]
requires: []
provides: [module-catalog, module-resolve]
affects: [13-03, 13-08]
key-files:
  created:
    - apps/backend/src/authz/modules/module-catalog.ts
    - apps/backend/src/authz/modules/module-catalog.spec.ts
    - apps/backend/src/authz/modules/module-resolve.ts
    - apps/backend/src/authz/modules/module-resolve.spec.ts
requirements-completed: [MOD-01, MOD-12, MOD-14]
duration: ~15min
completed: 2026-12-02
---

# Phase 13 Plan 01: Catálogo e resolução pura de módulos

Catálogo de 8 módulos (ids estáveis) com spec de paridade contra ACCESS_ITEMS, placeholders, permissões e menu, mais funções puras de módulos efetivos, fechamento de dependências e mudança com cascata.

## Tasks
1. Catálogo + spec de paridade (8 testes) — 193c795
2. module-resolve + spec (11 testes) — commit seguinte (feat(13-01): resolução pura)

## Deviations
Nenhuma. Plano executado como escrito.

## Verificação
jest `src/authz`: 9 suítes, 170 testes verdes; eslint e tsc do backend limpos. Integração e vitest não rodados (plano só adiciona módulos puros, sem consumidores).

## Self-Check: PASSED
