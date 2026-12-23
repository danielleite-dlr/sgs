# 261223-dtp — Datar o pagamento do contrato

**Pedido:** "no registro de pagamento devemos conseguir datar o pagamento caso tenha sido
data passadas" — com print do CT-2026-016, saldo de R$ 1.850,00 vencido há 35 dias.

## Situação antes

`recordContractPaymentsTx` gravava `paidAt: now` fixo, e mandava o mesmo `now` como
`occurredAt` do lançamento no caixa. Quem está regularizando o passado — e é o mesmo
cenário do 261223-mas e do 261223-lot — não tinha como dizer quando a cliente pagou.

O efeito não é cosmético: o Financeiro e a Previsão leem o caixa por `occurred_at`.
Lançar hoje um Pix recebido em 12/11 soma no mês errado **duas vezes** — infla dezembro e
deixa novembro a menos.

## Tarefas

1. `domain/backdate.ts`: a regra das datas informadas à mão para fato passado (futuro não,
   mais de 5 anos não, passado sim). A validação da assinatura passa a usar a mesma, para
   não divergirem com o tempo.
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-contracts-core.e2e.spec.ts`
2. `recordContractPaymentsTx` aceita `paidAt` opcional e usa a data no pagamento **e** no
   `occurredAt` do caixa. Auditoria guarda a data e se foi retroativo.
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-contract-payments.e2e.spec.ts`
3. `paidAt: DateTime` em `RecordContractPaymentInput`.
   verify: mesmo comando
4. Diálogo de pagamento: campo "Data do pagamento" com o padrão hoje, aviso de lançamento
   retroativo e trava enquanto a data estiver incompleta.
   verify: `npx vitest run src/features/bridal/__tests__/contract-detail.test.tsx`

## Decisões

- **Hoje não manda data.** O campo só vai no input quando a data difere de hoje; assim o
  pagamento do dia continua guardando a hora de verdade, em vez de virar meio-dia.
- **O caixa acompanha a data do pagamento.** É o ponto da mudança: sem isso o valor
  aparece no Financeiro de hoje e o pedido não se cumpre.
- **Sem piso na criação do contrato**, igual à assinatura: o dinheiro pode ter entrado
  antes de o contrato ser digitado.

## Fora de escopo

- Datar estorno e devolução.
- Editar a data de um pagamento já lançado.
