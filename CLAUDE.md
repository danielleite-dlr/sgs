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
npx vitest related --run <arquivo-de-src>      # só o que depende do que você mexeu
npx tsc --noEmit -p tsconfig.json

# e2e (playwright) — rodar da pasta apps/e2e
npx playwright test tests/<spec>               # a área mexida; o seed custa ~5 s

# staging (mesma VPS; faz o build a partir do working tree, não do HEAD)
./scripts/deploy-staging.sh      # https://sgs.jessicaseixasmakeup.com.br
```

Antes do push, rode o que a mudança alcança — `vitest related`, os specs da área, o tsc e
o eslint —, não a suíte inteira. Esta VPS tem 2 núcleos e o staging em cima: aqui o
frontend completo leva ~11 min e o e2e ~24, contra 2 e 7 no CI, que roda tudo a cada push.
Suíte completa local só quando a mudança for larga o bastante para valer a espera.
