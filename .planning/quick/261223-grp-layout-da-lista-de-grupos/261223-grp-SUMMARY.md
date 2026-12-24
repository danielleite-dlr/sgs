# 261223-grp — Layout da lista de Grupos de Noivas

## O que mudou

**`apps/frontend/src/features/bridal/pages/BridalGroupsPage.tsx`**

- A tabela crua virou o `Table` do design system (`groups-table`), com as mesmas colunas de
  antes menos uma: **Grupo**, Data do evento, Pessoas, Local, Status, Contrato.
- A coluna "Noiva" sumiu como coluna. O nome da noiva desce para a segunda linha da célula
  do grupo, em `text-xs text-neutral-500`, junto do nome do grupo — o mesmo desenho que o
  código do contrato ganhou em Contratos.
- Os selos de alerta (`group-unscheduled-*`, `badge-no-assistant-*`) continuam ao lado do
  nome do grupo.
- A busca saiu do bloco próprio que ficava acima e entrou na faixa dos filtros, com rótulo
  "Buscar" ligado ao `id="group-search"`. O `aria-label="Buscar grupos"` e o
  `data-testid="group-search"` foram mantidos, então nada que já apontava para o campo
  quebrou.
- Paginação de 10: `PAGE_SIZE`, `page`, e o `useEffect` que volta para a primeira página
  quando status, período, "só pendentes de assistente" ou busca mudam. Rodapé com
  `groups-range` ("Mostrando X–Y de N grupos"), `groups-prev`, `groups-page`
  ("Página X de Y") e `groups-next`.
- A linha inteira abre o grupo (`navigate('/noivas/:id')`); os links de dentro da linha
  chamam `stopPropagation` para não navegar duas vezes.

**`apps/frontend/src/features/bridal/__tests__/bridal-groups-page.test.tsx`**

Cinco testes novos no describe "layout da lista (mesmo padrão de Contratos)": a noiva sob o
nome do grupo e a ausência do cabeçalho "Noiva"; a linha inteira abrindo o detalhe; o rótulo
da busca; a paginação de 10 com o intervalo escrito, a navegação e o "Página 2 de 2"; e a
busca voltando o intervalo para a primeira página.

## Decisões

- **Sem cartões de resumo.** O pedido era "o mesmo padrão de layout de contratos", e o
  padrão de Contratos, depois da emenda do mesmo dia, não tem cartões. Levá-los para cá
  seria repetir num lugar novo o que acabou de ser desfeito no outro.
- **A busca ganhou rótulo, diferente de Contratos.** Lá ela é um campo solto com lupa; aqui
  ela entra ao lado de Status, De e Até, que são rotulados. Sem rótulo ficaria
  desalinhada na faixa.
- **Paginação no cliente.** A query `bridalGroups` já devolve tudo e a tela filtra em
  memória; paginar no servidor exigiria levar status, período, assistente pendente e busca
  para a query — outro trabalho, não este.
- **Zerar a página ao filtrar.** Sem isso a pessoa fica numa página 4 que deixou de existir
  e vê lista vazia com dados na mão.

## Verificação

- `npx vitest run src/features/bridal/__tests__/bridal-groups-page.test.tsx` → **16/16**
  (11 que já existiam + 5 novos)
- `npx vitest run` (frontend completo) → **213 arquivos, 1624 testes** (eram 1619)
- `npx tsc --noEmit -p tsconfig.json` → limpo
- `npx eslint src/features/bridal --max-warnings 0` → limpo
- `npx playwright test --timeout 120000` (e2e completo) → **94/94**, 24,1 min

## O que não entrou

- Paginação e ordenação no servidor.
- Seleção em lote (não há ação em lote para grupo).
- Cartões de resumo.

## Emenda (2026-12-24) — alinhamento coeso nas duas telas

O Daniel apontou nos prints que as colunas misturavam esquerda e direita sem regra, e que
as duas telas não combinavam entre si. A regra que ficou, igual nas duas:

- **À esquerda:** identificação e texto livre (Noiva/Grupo, Data do evento, Local).
- **À direita:** número, estado e selo (Total, Pago, Prazo/saldo, Situação; Pessoas,
  Status, Contrato) — um bloco contíguo encostado na borda da tabela.

Em **Contratos**, "Situação" era a única coluna à esquerda depois de três colunas de
dinheiro à direita; passou para a direita (`justify-end` no flex dos selos, porque
`text-right` não move filho flex).

Em **Grupos**, "Pessoas" estava alinhada à direita entre "Data do evento" e "Local", as
duas à esquerda — um número sozinho no meio do texto, que era o salto mais visível do
print. A coluna desceu para depois de "Local", e Status e Contrato foram para a direita
junto. Nenhum teste nem spec do e2e usa seletor posicional (`nth-child`), então a troca de
ordem não quebra nada.

**Verificação (smoke, a pedido dele):** `npx vitest run` nos dois arquivos de tela →
**40/40**; `tsc --noEmit` e `eslint src/features/bridal --max-warnings 0` limpos. Sem
bateria completa nem Playwright.

### Segunda emenda (2026-12-24) — largura das colunas

Mesmo alinhadas, as quatro últimas colunas ficavam espremidas no canto das duas telas: o
`Table` do DS é `w-full` com layout automático, e sem largura declarada a folga toda ia
para a primeira coluna (nome) e para a data. Larguras em porcentagem nos `TableHead`:

- **Contratos:** Noiva 26, Data 14, Total 13, Pago 13, Prazo/saldo 17, Situação 17.
- **Grupos:** Grupo 24, Data 14, Local 16, Pessoas 10, Status 14, Contrato 22.

São dicas, não camisa de força: o layout segue automático, então um nome fora da curva
ainda estica a coluna em vez de quebrar no meio. Smoke: 40/40 nos dois arquivos de tela,
`tsc` e `eslint` limpos.
