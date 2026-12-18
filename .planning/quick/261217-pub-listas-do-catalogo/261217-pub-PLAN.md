# Quick 261217-pub — Listas do catálogo: telefone sem quebra, busca, público e ícones

## Problema

Três pedidos do Daniel, na mesma sessão, todos sobre as telas de lista:

1. **Profissionais:** com sete colunas (nome com selos, e-mail, telefone, papel, categorias,
   status, ações), o telefone quebrava em duas linhas — "(11) 90000-" / "0099".
2. **Pacotes:** não tinha busca por nome nem filtro por noiva/debutante/social, e a coluna de
   ações era só o menu de 3 pontinhos.
3. **Serviços:** "a mesma coisa" — busca, filtro de público e ícones de ação.

Nem pacote nem serviço tinham qualquer campo de público: só existia `includesBridalAssistant`
("Com assistente"), e `eventKind` (noiva|debutante) existe apenas no grupo de noiva. Decisão do
Daniel: criar o campo no cadastro, com os itens existentes nascendo "não definido".

## Tarefas

### T1 — Profissionais: telefone numa linha só
- `pages/ProfissionaisPage.tsx`: e-mail sai da coluna própria e vira a segunda linha da coluna
  Nome; telefone, papel e status ganham `whitespace-nowrap`; categorias passam a mostrar no
  máximo 3 chips e resumir o resto em "+N" (com `title` listando as que sobraram), para a linha
  não crescer.
- verify: `npx vitest run src/pages/__tests__/profissionais-page.test.tsx`.

### T2 — Campo "Público" no backend (pacote e serviço)
- `src/catalog/audience.ts` + spec: `AUDIENCES` e `normalizeAudience` (aceita maiúscula e
  espaço; null/'' = não definido; fora da lista = `INVALID_AUDIENCE` em pt-BR).
- Prisma + migration `20261217180000_catalog_audience`: coluna `audience varchar(12)` em
  `packages` e `services`, com CHECK restringindo aos três valores.
- SDL `catalog.graphql`: `audience` em `Service`, `Package` e nos quatro inputs.
- `packages.service.ts` e `services.service.ts`: grava no create; no update, omitido mantém e
  null limpa.
- verify: `npx jest --config jest.config.ts src/catalog` e
  `npx jest --config jest-integration.config.ts --runInBand catalog-packages catalog-services`.

### T3 — Frontend: público no formulário e nas listas
- `features/catalog/audience.ts` (rótulos, `matchesAudience`), `AudienceFilter` e `AudienceBadge`.
- `PacoteForm` e `ServicoForm`: select "Público" (Não definido / Noiva / Debutante / Social).
- `PacotesPage` e `ServicosPage`: busca por nome, filtro de público, selo ao lado do nome.
- verify: `npx vitest run src/features/catalog`.

### T4 — Ícones no lugar dos 3 pontinhos
- `PacotesPage`: lápis (editar), relógio-calendário (cronograma do dia) e lixeira (desativar).
- `ServicosPage`: lápis (editar) e lixeira (desativar, com a confirmação de sempre).
- verify: vitest de `catalogo-publico-261217-pub`.

## Fora do escopo
- Classificar os pacotes e serviços que já existem: todos nascem "não definido" e o Daniel marca
  um a um na tela.
- `visitPackageOptions` continua deduzindo "social" por assistente/contrato; não passou a usar
  o campo novo.
- Relatório ou contrato por público.
