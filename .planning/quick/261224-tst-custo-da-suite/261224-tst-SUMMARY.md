# 261224-tst — Custo da suíte de testes

## Onde o tempo estava (medido, não estimado)

| Suíte | Testes | Antes | Depois |
|---|---|---|---|
| Backend unitário (jest) | 1108 | **38 s** | 38 s |
| Frontend (vitest) | 1624 | 747 s | **639 s** |
| E2E (Playwright) | 94 | 1446 s | 1446 s |

O backend faz 1108 testes em 38 s. O frontend faz 1624 em mais de dez minutos. A diferença
não é quantidade de teste: é andaime por arquivo.

Repartição do vitest antes: de 747 s, só **196 s eram teste rodando**. O resto era 272 s
de coleta, 166 s levantando um jsdom por arquivo e 29 s de preparo.

## O que mudou

**`apps/frontend/vitest.config.ts`**

- `environmentMatchGlobs: [['**/*.test.ts', 'node']]`. Levantar jsdom custa ~0,8 s por
  arquivo e teste de lógica pura não tem o que fazer com ele. Medido em 20 arquivos:
  **31,1 s → 13,8 s**, com o tempo de teste real idêntico (0,37 s).
- `pool: 'threads'` no lugar do `forks` padrão: mesma suíte, ~9% menos tempo, porque não
  se paga um processo novo por arquivo.

**`apps/frontend/src/test-setup.ts`**

O setup é todo sobre jsdom e quebrava em node (`window is not defined`). O corpo foi para
trás de `if (typeof window !== 'undefined')`. O `import '@testing-library/jest-dom'` ficou
estático: como `await import()`, o TypeScript recusa (os tipos do pacote não são módulo).

**Sete `.test.ts` declaram `// @vitest-environment jsdom`** — os que de fato precisam:
`access-hooks`, `error-reporter`, `commercial-permissions`, `device-token-api`,
`use-native-push`, `error-link` e `refresh-session`.

## A parte que importa do método

A lista dos que precisam de DOM **não** saiu de grep. Meu grep por
`@testing-library|document.|window.|localStorage` errou dos dois lados: marcou
`platform-ios`, que roda bem em node, e deixou passar `error-link` e `refresh-session`,
que dependem de DOM por tabela — um módulo importado toca `window` ao carregar. O certo
foi rodar os 57 em node e marcar quem quebrou.

## O que foi medido e recusado

- **`isolate: false`** — 78 s → 37 s nos mesmos 20 arquivos, e **82 dos 150 testes
  quebram**: estado vazando entre arquivos. Pagar isso em teste frágil não vale 40 s.
- **Pré-bundle de dependências** (`deps.optimizer.web`) — 71,1 s → 68,3 s, 4%. Mexe em
  como os módulos resolvem, por 3 s. Não entrou.

## Playwright: a hipótese anterior estava errada

O STATE dizia que, se fosse cortar, o alvo eram os `UX-*`. Medido no log da última rodada
completa: os 9 testes `UX-*` somam **132,9 s de 1446 s — 9%**. Apagar todos economizaria
dois minutos de vinte e quatro, e deixaria a aplicação sem nenhuma cobertura de celular.
**Cortar teste não é onde está o ganho.**

O tempo está na fila: `workers: 1` e `fullyParallel: false`, 94 testes a ~15 s cada, um
de cada vez. Nenhum teste é absurdo — o mais lento é 47 s.

Paralelizar é o ganho real (24 min → algo perto de 8), e custa trabalho: hoje o
`seed.setup.ts` cria **uma** organização e 39 dos 42 specs leem esse estado único. Há
specs que mexem em configuração global — `modulos-por-grupo` liga e desliga módulos do
grupo de empresa, `permissoes-perfis` altera itens de acesso —, então rodar em paralelo
sem isolar dados quebraria de forma intermitente, que é o pior tipo de quebra. O caminho
é o seed criar uma organização por worker e o `seed-state` passar a ser por
`parallelIndex`. **Não foi feito: é projeto, e depende de decisão do Daniel.**

## O ganho que não é de configuração

`vitest related` nas duas telas mexidas hoje: **9 arquivos, 131 testes, 52 s** — contra
639 s da suíte inteira. No ciclo de edição é isso que deveria rodar; a suíte completa cabe
no gate antes do push.

## Verificação

- `npx vitest run` → **213 arquivos, 1624 testes, 638,90 s** (eram 747,15 s)
- `npx jest --config jest.config.ts` → **92 suítes, 1108 testes, 38,6 s**
- `npx tsc --noEmit -p tsconfig.json` e `npx eslint src --max-warnings 0` → limpos

## O que não entrou

- Nenhum teste foi apagado.
- Isolamento por worker no Playwright (proposto, não feito).
- Pré-bundle de dependências e `isolate: false` (medidos e recusados).

## Emenda — o CI já faz em 9 minutos, e a decisão mudou por causa disso

Ao medir o CI para dimensionar o isolamento por worker, apareceu o número que faltava:

| Job do CI | Tempo |
|---|---|
| e2e | 7 min 27 s |
| integration | 7 min 06 s |
| frontend-unit | 2 min 28 s |
| frontend-codegen | 2 min 03 s |
| boot-time | 1 min 52 s |
| typecheck / lint | 49 s / 35 s |
| **CI inteiro (jobs em paralelo)** | **9 min 22 s** |

Os 24 min do e2e e os 11 min do vitest são **desta VPS**: 2 núcleos, 7 GB e os 15
containers do staging rodando em cima. O runner do GitHub faz o mesmo trabalho em menos de
um terço do tempo.

Com isso, o isolamento por worker perde a razão: levaria o job `e2e` para talvez 4 min,
mas o CI continuaria preso ao `integration` de 7 min — cerca de 2 min de ganho de parede,
por meio dia mexendo no seed e nos helpers de 39 specs. Aqui na VPS, com 2 núcleos, caberia
no máximo 2 workers disputando CPU com Chromium, backend e Postgres: 24 → talvez 15 min,
não os 8 que eu havia estimado. **Estimativa retirada; o Daniel descartou o trabalho.**

No lugar dele ficou registrado no `CLAUDE.md` o gate por área: `vitest related --run`
(52 s contra 639 s), os specs do Playwright da área mexida (o seed custa 5,4 s), tsc e
eslint. A suíte completa é com o CI, que roda tudo a cada push em 9 minutos.

## Emenda — o CI caiu no `e0a4dcb`, e por quê

`push-route.test.ts` usa `sessionStorage`. Passou a rodar em `node` e quebrou no CI com
`ReferenceError: sessionStorage is not defined` — 17 testes.

A varredura empírica que eu tinha feito (rodar os 57 em node e marcar quem quebra) não
pegou: **o Node desta VPS é o 26, que expõe `sessionStorage` como global; o do CI é o 22,
que não expõe**. O arquivo passava aqui e falhava lá — o pior tipo de verificação, a que
dá verde sem valer.

Duas correções:

1. `push-route.test.ts` declara `// @vitest-environment jsdom`.
2. O `test-setup.ts` ganhou o ramo `else`: quando não há DOM, apaga `sessionStorage` e
   `localStorage` do `globalThis`. A máquina local passa a reprovar o mesmo que o CI
   reprova, em vez de depender da versão do Node de quem roda.

Com o `else` no lugar, rodar os 57 arquivos reproduziu a falha do CI exatamente — 1
arquivo, 17 testes —, e depois da marcação: **57 arquivos, 501 testes verdes**.

**Lição para o gate local:** rodar a suíte completa aqui não garante o CI se o ambiente
diferir. Vale mais igualar o ambiente do que repetir o volume.
