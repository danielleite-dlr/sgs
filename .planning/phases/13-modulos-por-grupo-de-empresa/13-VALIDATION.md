---
phase: 13
slug: modulos-por-grupo-de-empresa
status: draft
nyquist_compliant: false
wave_0_complete: false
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
| MOD-01 | unit | `jest src/authz/modules/module-catalog.spec.ts` | ❌ W0 | ⬜ pending |
| MOD-02 | integration | `jest-integration modules-schema-smoke` | ❌ W0 | ⬜ pending |
| MOD-03 / MOD-12 | unit | `jest src/authz/modules/module-resolve.spec.ts` | ❌ W0 | ⬜ pending |
| MOD-04 | unit | `jest src/authz/access/access-resolve.spec.ts` | ✅ estender | ⬜ pending |
| MOD-05 | unit + integration | `jest src/authz/modules/module-inventory.spec.ts`; `jest-integration phase13-module-guard` | ❌ W0 | ⬜ pending |
| MOD-06 | integration | `jest-integration phase13-core-leaks` | ❌ W0 | ⬜ pending |
| MOD-07 | integration | `jest-integration phase13-public-endpoints` | ❌ W0 | ⬜ pending |
| MOD-08 | integration | `jest-integration phase13-side-effects` | ❌ W0 | ⬜ pending |
| MOD-09 / MOD-13 | integration | `jest-integration phase13-admin-groups` | ❌ W0 | ⬜ pending |
| MOD-02 / MOD-09 (RLS) | integration | `jest-integration phase13-rls-modules` | ❌ W0 | ⬜ pending |
| MOD-10 | frontend | `vitest run src/features/admin` | ❌ W0 | ⬜ pending |
| MOD-11 | frontend | `vitest run src/features/access src/features/operations src/features/clients src/features/commercial` | parcial | ⬜ pending |
| MOD-14 | e2e | `playwright test modulos-por-grupo.spec.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/backend/src/authz/modules/module-catalog.spec.ts`, `module-resolve.spec.ts`, `module-inventory.spec.ts`
- [ ] `apps/backend/test/integration/helpers/phase13-fixtures.ts` — 2 orgs, grupos, overrides, admin master e não-master; `setGroupModules` / `setOrgOverride`
- [ ] Integração: `phase13-module-guard`, `phase13-core-leaks`, `phase13-public-endpoints`, `phase13-side-effects`, `phase13-admin-groups`, `phase13-rls-modules`
- [ ] Fixtures que criam orgs (`phase3/4/9/10-fixtures.ts`, `rls-isolation.spec.ts`, `apps/e2e/support`) compatíveis com `group_id`
- [ ] `apps/frontend/src/features/access/__tests__/access-fixture.ts` com `enabledModules`
- [ ] `apps/frontend/src/features/admin/__tests__/`
- [ ] `apps/e2e/tests/modulos-por-grupo.spec.ts`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Menu some em até ~1 min no app instalado (iPhone/Android) | MOD-11 | Depende do app instalado e do polling real | No staging, desligar Comercial da empresa de teste pelo admin; no celular, trocar de tela e conferir que o menu Comercial sumiu; religar e conferir que voltou |
| Textos do aviso "o que fica oculto" e da confirmação "afeta N empresas" | MOD-09 / MOD-10 | Conferência de tom e clareza pela usuária | No /admin, desligar Contratos da Studio JS de teste e ler o aviso antes de confirmar |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
