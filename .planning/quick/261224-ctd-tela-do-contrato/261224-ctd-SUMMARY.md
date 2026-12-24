# 261224-ctd — A tela do contrato no padrão do DS

## O que mudou

**`apps/frontend/src/features/bridal/pages/ContractDetailPage.tsx`**

- O resumo do topo virou a ficha `<dl>` do mesmo molde de Grupos de Noivas
  (`contract-detail-sheet`): grade de 2 colunas, 4 a partir de `sm`, rótulos
  `text-overline uppercase`. Campos: Situação (as badges), a pessoa do evento (**Noiva** ou
  **Debutante**), Contratante, Data do evento e Grupo.
- **Contratante só aparece quando é outra pessoa** (`contractorClientId !==
  brideClientId`). Na noiva, ela é a própria contratante e o nome aparecia duas vezes
  lado a lado.
- `max-w-none` em todos os `Card` da tela e `items-start` na grade de cima, para os cards
  usarem a largura da página e não esticarem até a altura do vizinho.
- Tabelas: as colunas de número ficaram com `w-[1%] whitespace-nowrap` e respiro
  (`px-md`), e uma coluna de texto (Vencimento, Serviço, Método) absorve o resto —
  antes "Pago" e "Situação" ficavam grudados e os valores espalhados pela largura toda.
  Números com `tabular-nums`.
- O texto do contrato ficou numa caixa de `max-h-[32rem]` com rolagem e medida de leitura
  de `80ch`; antes o documento esticava a página por mais de uma tela.

**`.../components/ContractLinkCard.tsx`** — `max-w-none` no card da assinatura.

## Decisões

- **O `Card` do DS continua com `max-w-[400px]`**, como no 261224-cfg: mexer no teto
  atinge a aplicação inteira e é trabalho próprio.
- **A regra do Contratante é "pessoa diferente", não "é debutante"**: cobre o responsável
  da debutante, que é o caso real levantado, e também a noiva cujo contrato está no nome de
  outra pessoa — aí o nome de quem assina continua à vista.

## Verificação

- `npx vitest run src/features/bridal` → **27 arquivos / 251 testes**
- `npx playwright test tests/contrato-pela-noiva.spec.ts tests/noivas-contrato.spec.ts tests/debutante-contrato.spec.ts` → **14/14** (`contrato-pela-noiva` passou a usar `contract-detail-contractor` no lugar do `span` com "Contratante: <nome>")
- `tsc` limpo no frontend e no e2e; `eslint` limpo no frontend
- Conferência visual: screenshots da tela em 1600 px, noiva e debutante, geradas por spec
  temporário (apagado) e inspecionadas

## O que não entrou

- Campos, regras ou textos do contrato; só o arranjo da tela.
