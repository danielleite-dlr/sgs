---
phase: 13-modulos-por-grupo-de-empresa
plan: 02
subsystem: database
tags: [prisma, postgres, rls, multi-tenant, modules, security-definer]
requires: []
provides:
  - company_groups, company_group_modules, organization_module_overrides (RLS forçada)
  - organizations.group_id (NOT NULL, DEFAULT Studio de noivas)
  - funções admin_list_clients (estendida), admin_list_groups, admin_group_orgs, admin_module_data_counts
  - helpers de teste phase13-fixtures.ts
affects: [13-03, 13-08, 13-12]
tech-stack:
  added: []
  patterns: [exceção por tenant com RLS forçada, leitura cross-tenant só por SECURITY DEFINER restrita a platform admin]
key-files:
  created:
    - apps/backend/prisma/migrations/20261203000000_phase13_modules/migration.sql
    - apps/backend/test/integration/helpers/phase13-fixtures.ts
    - apps/backend/test/integration/phase13-modules-schema.e2e.spec.ts
    - apps/backend/test/integration/phase13-rls-modules.e2e.spec.ts
  modified:
    - apps/backend/prisma/schema.prisma
key-decisions:
  - "organizations.segment permanece na tabela nesta fase (sem leitores novos); sai do GraphQL/UI no 13-12"
  - "organizations.group_id NOT NULL com DEFAULT do Studio de noivas só para fixtures; produção sempre informa o grupo"
  - "company_group_modules guarda só módulos ligados; organization_module_overrides só diferenças"
  - "UUIDs fixos: Studio ...0001, Salão ...0002, Clínica ...0003"
requirements-completed: [MOD-02, MOD-14]
duration: 40min
completed: 2026-12-02
---

# Phase 13 Plan 02: Modelo de dados dos módulos Summary

Migração `20261203000000_phase13_modules` com grupos de plataforma, exceção por empresa com RLS forçada, matriz D-09, backfill de todas as empresas no Studio de noivas (D-10) e funções admin SECURITY DEFINER.

## Tarefas

1. Migração e Prisma schema — commit `89c96d5`
2. Helpers e suítes de schema e RLS — commit `db564e6`

## Resultado

- Banco local: Clínica 5, Salão 5, Studio 8 módulos; 0 orgs fora do Studio; FORCE RLS `t`; 0 exceções.
- `phase13-modules-schema` e `phase13-rls-modules`: 8 testes passando.
- `tsc --noEmit` do backend sem erro após `prisma generate`.
- Nomes de tabela/coluna das contagens conferidos no banco: `deleted_at` só em commission_rules, products, packages, commercial_leads, commercial_deals; comandas usa `status` (`open`/`cancelled`).

## Deviations from Plan

None - plano executado como escrito. Observação: `prisma migrate diff` não foi rodado; o índice funcional `uq_company_groups_name` existe só no SQL (o repo usa migrações manuais), então pode aparecer como drift.

## Notas

- `organization_module_overrides` referencia `organizations` sem CASCADE: suítes que criam mundo de teste devem chamar `clearOrgOverrides` antes de destruir o mundo (documentado no helper).
- Falhas de typecheck/teste em `apps/backend/src/authz/modules/*` (plano 13-01, paralelo) não eram propriedade deste plano.
- Migração aplicada apenas no banco local `sgs_dev`.

## Resultado da integração completa

Ver relatório final (suíte completa executada no fim).

## Self-Check: PASSED
