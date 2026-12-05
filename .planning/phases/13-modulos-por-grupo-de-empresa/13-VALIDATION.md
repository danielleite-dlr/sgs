---
phase: 13
slug: modulos-por-grupo-de-empresa
status: validated
nyquist_compliant: true
wave_0_complete: true
created: 2026-12-02
---

# Phase 13 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Fonte: `13-RESEARCH.md` §Validation Architecture.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Jest 29 (backend unit + integration), Vitest 2 + Testing Library (frontend), Playwright (`apps/e2e`) |
| **Config file** | `apps/backend/jest.config.ts`, `apps/backend/jest-integration.config.ts`, `apps/frontend/vite.config.ts`, `apps/e2e/playwright.config.ts` |
| **Quick run command** | `pnpm --filter @sgs/backend exec jest src/authz` |
| **Full suite command** | `pnpm --filter @sgs/backend test && pnpm --filter @sgs/backend test:integration && pnpm --filter @sgs/frontend test` |
| **Estimated runtime** | ~30 s (quick) / ~10 min (full) |

---

## Sampling Rate

- **After every task commit:** quick run (`jest src/authz`) e/ou `vitest run <pasta tocada>`
- **After every plan wave:** backend unit completo + integração `phase13-*` e `phase10-*` (regressão) + vitest completo
- **Before `/gsd:verify-work`:** suíte completa verde + e2e `modulos-por-grupo.spec.ts`; rodar a integração inteira ao menos uma vez após a migração (fixtures com `segment`/`group_id`)
- **Max feedback latency:** 60 seconds (quick run)

---

## Per-Task Verification Map

Preenchido pelo planner/executor por tarefa. Mapa requisito → teste:

| Requirement | Test Type | Automated Command | File Exists | Status |
|-------------|-----------|-------------------|-------------|--------|
| MOD-01 | unit | `jest src/authz/modules/module-catalog.spec.ts` | ✅ | ✅ green |
| MOD-02 | integration | `jest-integration phase13-modules-schema` | ✅ | ✅ green |
| MOD-03 / MOD-12 | unit | `jest src/authz/modules/module-resolve.spec.ts module-load.spec.ts` | ✅ | ✅ green |
| MOD-04 | unit | `jest src/authz/access/access-resolve.spec.ts` | ✅ estendido | ✅ green |
| MOD-05 | unit + integration | `jest src/authz/modules/module-inventory.spec.ts`; `jest-integration phase13-module-guard` | ✅ | ✅ green |
| MOD-06 (agenda) | integration | `jest-integration phase13-core-leaks-agenda` | ✅ | ✅ green |
| MOD-06 (ficha/comanda) | integration | `jest-integration phase13-core-leaks-ficha` | ✅ | ✅ green |
| MOD-07 | integration | `jest-integration phase13-public-endpoints` | ✅ | ✅ green |
| MOD-08 | integration | `jest-integration phase13-side-effects` | ✅ | ✅ green |
| MOD-09 / MOD-13 | unit + integration | `jest src/admin`; `jest-integration phase13-admin-groups` | ✅ | ✅ green |
| MOD-02 / MOD-09 (RLS) | integration | `jest-integration phase13-rls-modules` | ✅ | ✅ green |
| MOD-10 | frontend | `vitest run src/features/admin` | ✅ | ✅ green |
| MOD-11 | frontend | `vitest run src/features/access src/features/operations src/features/clients src/features/commercial src/__tests__` | ✅ | ✅ green |
| MOD-14 | e2e | `playwright test modulos-por-grupo.spec.ts` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

Integração inteira (122 suítes, 1158 testes) verde em 2026-12-05.

---

## Wave 0 Requirements

- [x] `apps/backend/src/authz/modules/module-catalog.spec.ts`, `module-resolve.spec.ts`, `module-inventory.spec.ts`
- [x] `apps/backend/test/integration/helpers/phase13-fixtures.ts` — 2 orgs, grupos, overrides, admin master e não-master; `setGroupModules` / `setOrgOverride`
- [x] Integração: `phase13-module-guard`, `phase13-core-leaks-agenda`, `phase13-core-leaks-ficha`, `phase13-public-endpoints`, `phase13-side-effects`, `phase13-admin-groups`, `phase13-rls-modules`
- [x] Fixtures que criam orgs (`phase3/4/9/10-fixtures.ts`, `rls-isolation.spec.ts`, `apps/e2e/support`) compatíveis com `group_id`
- [x] `apps/frontend/src/features/access/__tests__/access-fixture.ts` com `enabledModules`
- [x] `apps/frontend/src/features/admin/__tests__/`
- [x] `apps/e2e/tests/modulos-por-grupo.spec.ts`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Menu some em até ~1 min no app instalado (iPhone/Android) | MOD-11 | Depende do app instalado e do polling real | No staging, desligar Comercial da empresa de teste pelo admin; no celular, trocar de tela e conferir que o menu Comercial sumiu; religar e conferir que voltou |
| Textos do aviso "o que fica oculto" e da confirmação "afeta N empresas" | MOD-09 / MOD-10 | Conferência de tom e clareza pela usuária | No /admin, desligar Contratos da Studio JS de teste e ler o aviso antes de confirmar |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 60s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** aprovado no gate local em 2026-12-05 (verificações manuais acima ficam para o 13-14, no staging)

## Deploy staging

- **Data:** 2026-12-05. Backup antes do deploy: `/root/sgs-backups/stg-pre-modulos-20261205-1227.sql.gz` (556 KB).
- **Deploys:** `./scripts/deploy-staging.sh` no commit `2985023` e de novo no `0eb7bb9` (telas do Comercial na paleta). Os dois terminaram com "✓ Deploy concluído". O commit final `e7dbc66` muda só um spec de E2E.
- **Conferências (somente leitura):**
  - migração `20261203000000_phase13_modules` aplicada: 1 linha
  - grupos: Clínica de estética|5, Salão de beleza|5, Studio de noivas|8
  - empresas fora do Studio de noivas: 0 (3 empresas no total)
  - `organization_module_overrides`: 0 linhas; RLS `t|t` (ligada e forçada)
  - Studio JS antes × depois: contratos 63/63, comandas 124/124, grupos de noivas 64/64, leads 321/321
  - `/login` responde 200; backend sem erro de schema nos logs
- **CI:** run `47538112057` do commit `e7dbc66` com `success` (lint, typecheck, boot-time, frontend-unit, frontend-codegen, integration, e2e).
  - Para ficar verde foram corrigidas falhas anteriores à fase: testes de estilo das telas do Comercial (`8db1731`) e os E2E `comercial-funil` e `comercial-formulario`, desatualizados pelo redesenho do Comercial (`0eb7bb9`, `e7dbc66`).
