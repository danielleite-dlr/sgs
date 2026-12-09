# SGS — Gestor Beauty

Plataforma de gestão para salões, clínicas de estética e estúdios de noivas.
Produto e interface em **pt-BR**: mensagens de erro, rótulos e textos de teste em português.

## Monorepo (pnpm)

| Pasta | O que é |
|---|---|
| `apps/backend` | NestJS, GraphQL **SDL-first** (`src/graphql/schema/*.graphql`), Prisma, PostgreSQL com RLS via pgbouncer |
| `apps/frontend` | React + Vite, Apollo Client, Tailwind + shadcn/ui, vitest + testing-library |
| `apps/e2e` | Playwright |
| `apps/mobile`, `apps/whatsapp-extension`, `packages/shared` | app Android, extensão do WhatsApp Web, código comum |

Autorização em três camadas, todas no backend: catálogo de permissões por papel
(`src/authz/permissions.catalog.ts`), itens de acesso por pessoa (`src/authz/access/`) e
módulos ligados por grupo de empresa (`src/authz/modules/`). Resolver sem
`@RequirePermission`/`@RequireAccess` é bug.

## Fluxo de trabalho

Mudança pequena → `.planning/quick/<YYMMDD>-<xxx>-<slug>/` com `<id>-PLAN.md` (tarefas +
`verify:` de cada uma) e `<id>-SUMMARY.md` (o que mudou, decisões, verificação, o que não
entrou), mais uma linha na tabela quick do `.planning/STATE.md`.

Commits: `feat(scope): ...` com o porquê no corpo, depois `docs(quick-<id>): hash no STATE`.
As convenções e decisões de cada fase vivem no `.planning/`, não aqui.

Nunca commitar: `.env.staging*` e qualquer arquivo com segredo.

## Comandos

```bash
# backend (jest) — rodar da pasta apps/backend
npx jest --config jest.config.ts <caminho>                   # unitários
npx jest --config jest-integration.config.ts --runInBand <caminho>   # integração (precisa do Postgres de dev)
npx tsc --noEmit -p tsconfig.json

# frontend (vitest) — rodar da pasta apps/frontend
npx vitest run <caminho>
npx tsc --noEmit -p tsconfig.json

# staging (mesma VPS; faz o build a partir do working tree, não do HEAD)
./scripts/deploy-staging.sh      # https://sgs.jessicaseixasmakeup.com.br
```
