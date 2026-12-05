---
phase: 13-modulos-por-grupo-de-empresa
plan: 12
subsystem: admin-ui
tags: [admin, modules, company-groups, frontend, graphql]
requires: [13-08]
provides:
  - /admin com abas Clientes | Grupos (AdminPage)
  - aba Grupos (lista; criar, editar e excluir só para o master)
  - GroupFormDialog com liga/desliga por módulo, dependências e cascata
  - ModuleChangeConfirmDialog ("Isto afeta N empresas." e o que fica oculto), reutilizado na empresa
  - ClientModulesSection (grupo + módulos da empresa com etiqueta "exceção") no diálogo Editar
  - grupo obrigatório no "Novo cliente"; coluna Grupo na lista
  - SDL e frontend sem segment
affects: [13-11, 13-13, 13-14]
key-files:
  created:
    - apps/frontend/src/features/admin/api/admin-groups.api.ts
    - apps/frontend/src/features/admin/lib/module-state.ts
    - apps/frontend/src/features/admin/pages/AdminPage.tsx
    - apps/frontend/src/features/admin/components/AdminGroupsTab.tsx
    - apps/frontend/src/features/admin/components/GroupFormDialog.tsx
    - apps/frontend/src/features/admin/components/ModuleChangeConfirmDialog.tsx
    - apps/frontend/src/features/admin/components/ClientModulesSection.tsx
    - apps/frontend/src/features/admin/__tests__/admin-fixtures.ts
    - apps/frontend/src/features/admin/__tests__/module-state.test.ts
    - apps/frontend/src/features/admin/__tests__/admin-groups-tab.test.tsx
    - apps/frontend/src/features/admin/__tests__/client-modules-section.test.tsx
  modified:
    - apps/backend/src/graphql/schema/admin.graphql
    - apps/backend/src/admin/admin.resolver.ts
    - apps/backend/src/admin/admin.service.ts
    - apps/frontend/src/features/admin/api/admin.api.ts
    - apps/frontend/src/features/admin/pages/AdminClientsPage.tsx
    - apps/frontend/src/router.tsx
key-decisions:
  - "Rótulos e dependências dos módulos vêm de adminModules; o frontend só espelha as regras para reagir antes de gravar (o servidor revalida)"
  - "Na empresa: ligar grava direto; desligar e trocar de grupo passam pela confirmação do que fica oculto"
  - "Valor gravado na empresa: igual ao grupo → enabled null (remove a exceção); diferente → boolean"
  - "Troca de grupo pré-visualiza com os módulos do novo grupo mais as exceções atuais (D-13)"
  - "A coluna organizations.segment continua no banco (decisão do 13-02); só saiu do GraphQL e do frontend"
  - "Grupo é mostrado como select nativo (NATIVE_SELECT_CLASS), como nos outros formulários — decisão provisória de visual, conferir com a usuária no checkpoint de verificação (13-14)"
requirements-completed: [MOD-09, MOD-10, MOD-12]
completed: 2026-12-05
---

# Phase 13 Plan 12: Tela do admin para grupos e módulos Summary

O /admin ganhou as abas Clientes e Grupos: o master cria e edita grupos com liga/desliga por módulo, dependências e cascata; qualquer admin troca a empresa de grupo e abre exceção por módulo, sempre com confirmação do que fica oculto antes de desligar. "Novo cliente" exige grupo e `segment` saiu do GraphQL e do frontend.

## Tarefas

1. Sem segment, API de grupos e regras de tela — commit `9b0a699`
2. Abas Clientes | Grupos, edição de grupo e confirmação — commit `49e8fbf`
3. Grupo e módulos da empresa e grupo no "Novo cliente" — commit `fa6da13`

## Verificação

- lint backend/frontend e `pnpm -r typecheck` limpos; codegen SDL ok, `apps/frontend/src/gql` inexistente
- vitest `src/features/admin` + `src/__tests__`: 6 arquivos, 62 testes verdes
- integração `phase13-admin-groups` e `phase10-access-admin`: 21 testes verdes (sem `segment`)
- gate: lint e typecheck limpos; jest unitário 83 suítes, 997 testes verdes; vitest 1365 verdes, só as 3 falhas de estilo antigas do Comercial (nenhum arquivo do admin)

## Deviations from Plan

- O cabeçalho (título, Acessos, Sair) e o `PlatformAccessDialog` saíram do `AdminClientsPage` para o `AdminPage`; o `AdminClientsPage` virou só o conteúdo da aba.
- O seletor de grupo é `<select>` nativo com `NATIVE_SELECT_CLASS` (padrão dos formulários existentes) em vez do `Select` do Radix: funciona com `register` do react-hook-form e é testável em jsdom.
- Os testes de componente simulam os hooks da API (`vi.mock`) em vez de `MockedProvider`.
- Diálogo Editar ganhou rolagem (`max-h-[90vh] overflow-y-auto`) por causa da seção de módulos.
- `module-state.ts` ganhou também `cascadeMessage` (frase da cascata), usada nas duas telas.

## Self-Check: PASSED
