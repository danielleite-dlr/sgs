# 261222-cpg — Pagamento de comissão à profissional

**Pedido:** na tela Comissões calculadas, "inserir se algum valor já foi pago, se tem
algo em aberto e inserir pagamento para a profissional".

**Escolhas da usuária:** lançamento por valor e data (não quitação item a item); o
pagamento entra no Financeiro como saída.

## Situação antes

O sistema calcula comissão (`commission_records`, por item de comanda, accrual/reversal)
e nunca soube pagá-la. `cash_movements` é livro só de entradas de cliente — comanda e
contrato; tem `member_id`, mas nenhum `kind` de saída. `fixed_expenses` é despesa fixa
recorrente, sem profissional.

**Cuidado que define o desenho:** `financialSummary` soma `received` de `cash_movements`
*sem filtrar kind* (financial.service.ts:92). Gravar a saída ali faria "Recebido" virar
saldo e mudaria em silêncio um número que a usuária já lê. Por isso o pagamento vai em
tabela própria, e o Financeiro ganha um total separado.

## Tarefas

1. Migration `commission_payments`: organization_id, member_id, amount (>0), paid_on
   (date local), method, note, created_by, reverses_payment_id (estorno), created_at.
   RLS ENABLE + FORCE com a policy `tenant_isolation` das demais. Índice
   (organization_id, member_id, paid_on).
   verify: `npx prisma migrate dev` no banco de dev + `npx prisma validate`
2. Permissão `commissionPayment.write` no catálogo (Admin e Gerente), com item de acesso
   por pessoa, como `financial.expenseWrite`. Leitura segue `commissionRecord.read`.
   verify: `npx jest --config jest.config.ts src/authz`
3. `financial.graphql`: `CommissionMemberTotal` ganha `paidTotal` e `openTotal`; query
   `commissionPayments(from,to,memberId)`; mutations `recordCommissionPayment` e
   `reverseCommissionPayment`. `FinancialSummary` ganha `commissionsPaidTotal`
   (receivedTotal fica intocado).
   verify: `npx tsc --noEmit -p tsconfig.json`
4. Serviço: gravar/estornar pagamento e somar pago por profissional no período (por
   `paid_on`), com `openTotal = total ganho − pago`. Estorno é linha negativa que aponta
   para a original, como `contract_payments` já faz.
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/phase8-commission-payment.e2e.spec.ts`
5. Frontend: colunas "Já pago" e "Em aberto" na tabela de Comissões calculadas, botão
   "Registrar pagamento" (valor, data, forma, observação) e a lista de pagamentos do
   período com estorno.
   verify: `npx vitest run src/features/operations`
6. Lint e tipos nas duas pontas.
   verify: `npx eslint` nos dois apps e `npx tsc --noEmit`

## Decisões

- **Período é o do pagamento.** "Já pago" soma os pagamentos cuja data cai no filtro. Com
  isso, pagar em janeiro o ganho de dezembro aparece em janeiro — é o que "valor e data"
  implica, e a alternativa (amarrar pagamento a competência) era a opção de quitar item a
  item, que a usuária não quis.
- **Estorno em vez de edição/exclusão.** O histórico de dinheiro não se reescreve; é a
  mesma regra de `contract_payments`.
- **`receivedTotal` não muda.** A saída aparece como total próprio, para não alterar o
  sentido de um indicador existente.

## Fora de escopo

- Quitar atendimento por atendimento (opção recusada).
- Adiantamento/vale com saldo a descontar no mês seguinte.
- Pagamento em lote para várias profissionais de uma vez.
