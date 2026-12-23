# 261223-prv — Abrir o contrato pela Previsão de caixa (resumo)

**Origem:** o print da Previsão mostrava sete linhas "Contrato CT-2026-0xx — restante"
marcadas "em atraso", e nenhuma delas levava a lugar nenhum. "Ao clicar no contrato eu
seja redirecionado para a tela do mesmo para que possa editar e fazer as
atribuições/ações necessárias."

## O que mudou

**`PrevisaoPage`** — a descrição das linhas de origem `contract_installment` e
`contract_balance` virou link para `/contratos/:id`, com
`data-testid="forecast-contract-link"`. O id já vinha pronto: `refId` do item é o
`contractId` (`forecast.ts`). As outras origens continuam texto.

O link só aparece para quem tem o módulo `contratos` (`useHasAccess`) — sem ele a pessoa
cairia numa tela negada, e um link que não leva a nada é pior que texto.

## Decisões

- **Só as linhas de contrato.** Agendamento e comissão também têm `refId`, mas o pedido é
  sobre contrato; linkar o resto por conta própria seria inventar destino.
- **Link de verdade, não `onClick` na linha.** Abre em outra aba pelo meio do mouse,
  aparece na navegação por teclado, e a linha inteira clicável brigaria com os selos
  ("em atraso", "sem regra de comissão").

## Verificação

- `previsao-page.test.tsx`: **2 testes novos** (os dois links apontam para o mesmo
  contrato e trazem o rótulo da linha; o agendamento segue `<span>`; sem o módulo
  `contratos` nenhum link é renderizado). Arquivo: **8 testes**.
- Suíte do frontend: **212 arquivos, 1600 testes**. `tsc --noEmit` e `eslint` verdes.

## O que não entrou

- Linkar agendamento e comissão às telas delas.
- Filtro "só contratos em atraso" na previsão.
