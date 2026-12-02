# 261201-cp1 — Resumo

- Backend: `clientSearchCondition` + `list` via `$queryRaw` (com `organization_id` explícito além do RLS). Sem migração.
- Frontend: campo de busca em ProfissionaisPage (i18n `team.search.*`); `matchesNameOrPhone` em `lib/search-text.ts`.
- Testes: clients.e2e 18 ok; unit clients 20 ok; frontend 225 ok (profissionais, bridal, lib); tsc/eslint limpos.
