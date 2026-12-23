# 261223-lot — Marcar vários contratos como assinados pela lista (resumo)

**Origem:** o 261223-mas deu o caminho para registrar contrato assinado fora do sistema,
mas de um em um. Com 44 contratos presos em rascunho — e portanto fora da Previsão de
caixa, que só conta contrato ativo — seriam 44 telas, 44 diálogos e a mesma data digitada
44 vezes. Na prática ninguém faz, e a Previsão segue zerada.

## O que mudou

**`markContractsSigned(ids, signedAt, note)`** — mutation nova, mesmas permissões da
singular (`contract.write` + acesso `criar-contrato`). Devolve `contracts` (os marcados),
`failures` (os recusados, com o motivo) e `errors` (o que invalida o lote inteiro).

**`ContractsService.markSignedMany`** — valida data e observação **uma vez** para o lote e
só depois entra no laço, gravando **contrato por contrato, cada um na sua transação**. Com
44 contratos, uma transação só significaria que um cancelado no meio desfaz os 43 bons; do
jeito que ficou, o que dá certo é gravado e o que não dá volta identificado. Ids repetidos
contam uma vez. Teto de 200 por lote.

A validação de data/observação saiu de dentro do `markSigned` e virou
`checkManualSignature`, usada pelos dois caminhos — é o que faz um erro de data voltar como
**um** erro de lote em vez de 44 recusas idênticas.

**Lista de Contratos** — coluna de caixinhas à esquerda, só para quem pode escrever e só na
linha de contrato **sem assinatura**. Caixinha de "selecionar todos" no cabeçalho, com
estado parcial. Com algo selecionado aparece a barra: "N contratos selecionados", "Marcar
como assinados" e "Limpar seleção". O clique na caixinha não abre o contrato
(`stopPropagation`, porque a linha inteira é clicável).

**`MarkSignedBulkDialog`** — uma data e uma observação para o lote, com o aviso de que
contrato assinado em outro dia se marca pela tela dele. Havendo recusa parcial, o diálogo
**não fecha**: lista quem ficou de fora pelo código do contrato, senão a pessoa marca 40 de
44 e vai embora achando que marcou tudo.

## Decisões

- **Só `draft` e `awaiting_acceptance` entram na seleção.** Contrato `active` já tem aceite
  — link público, ZapSign ou marcação anterior — e marcar em lote sobrescreveria prova de
  verdade com uma afirmação do studio. Quem precisar mesmo disso usa a tela do contrato.
- **Uma transação por contrato.** Ver acima: o lote todo numa transação transforma um
  contrato cancelado no meio num lote inteiro perdido.
- **A seleção zera ao mudar filtro ou busca** e, no envio, é cruzada com o que está na tela:
  não há como marcar em lote um contrato que não se está mais vendo.

## Verificação

- `phase4-contracts-core`: **54 testes**, 6 novos — lote com a mesma data; um cancelado no
  meio não derruba o resto e os bons ficam `active` de verdade no banco; contrato
  inexistente volta como recusa e não como erro do lote; id repetido conta uma vez; data no
  futuro para o lote antes de tocar em qualquer contrato (o rascunho segue rascunho);
  seleção vazia recusada.
- `contracts-page.test.tsx`: **20 testes**, 5 novos — caixinha só em contrato sem
  assinatura; selecionar todos conta 2 de 3; envio com os ids e a data digitados (a mutation
  só casa se bater) e a barra some depois; recusa parcial mostra o código e segura o
  diálogo; sem `contract.write` não há caixinha.
- Backend: **1108** unitários, `tsc` e `eslint` verdes. Frontend: **213 arquivos, 1612
  testes**, `tsc` e `eslint` verdes.

## O que não entrou

- Correção direta no banco de staging (era o caminho 2 que ofereci; o Daniel escolheu este).
- Desfazer a marcação, em lote ou sozinha.
