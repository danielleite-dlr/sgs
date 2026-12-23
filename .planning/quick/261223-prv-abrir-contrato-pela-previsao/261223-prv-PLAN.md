# 261223-prv — Abrir o contrato pela Previsão de caixa

**Pedido:** "preciso depois que nessa tela, ao clicar no contrato eu seja redirecionado
para a tela do mesmo par que possa editar e fazer as atribuicoes/acoes necessarias"
(print da Previsão de caixa, com sete linhas "Restante de contrato" em atraso).

## Situação antes

As linhas da previsão são texto puro. Vendo "Contrato CT-2026-001 — restante · em
atraso", a única saída é decorar o código, ir em Contratos e procurar. O item já carrega
`refId`, que para `contract_installment` e `contract_balance` é o id do contrato
(`forecast.ts`), mas a tela não usava.

## Tarefas

1. `PrevisaoPage`: a descrição das linhas de contrato vira link para `/contratos/:id`,
   com `data-testid="forecast-contract-link"`. As demais origens seguem texto.
   verify: `npx vitest run src/features/operations/__tests__/previsao-page.test.tsx`
2. Quem não tem o módulo `contratos` não vê o link (cairia em tela negada): `useHasAccess`.
   verify: mesmo arquivo
3. Tipos e lint.
   verify: `npx tsc --noEmit -p tsconfig.json` e `npx eslint src --max-warnings 0`

## Decisões

- **Só as linhas de contrato.** Agendamento, comissão e despesa fixa também têm `refId`
  ou origem, mas o pedido é sobre contrato; linkar o resto sem combinar seria inventar.
- **Link, não `onClick` na linha.** Abre em nova aba com o meio do mouse e aparece no
  teclado — e a linha inteira clicável atrapalharia o selo "em atraso".

## Fora de escopo

- Linkar agendamento e comissão.
- Filtro "só contratos em atraso" na previsão.
