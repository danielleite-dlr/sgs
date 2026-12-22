# 261222-cpg — Pagamento de comissão à profissional (resumo)

**Pedido:** na tela Comissões calculadas, "inserir se algum valor já foi pago, se tem algo
em aberto e inserir pagamento para a profissional".

## O que mudou

**Banco** — `20261222180000_commission_payment`: tabela `commission_payments`
(`amount` com `CHECK (amount <> 0)` para aceitar a linha negativa do estorno, `paid_on`
date, `method`, `note`, `reverses_payment_id`, `created_by`), índices `ix_compay_*`,
`uq_compay_reverses` (um estorno por pagamento), RLS `ENABLE`/`FORCE` + policy
`tenant_isolation`, `GRANT` para `sgs_app` e seed de `commissionPayment.write` em
`role_permissions` para ADMIN e MANAGER.

**Backend** — `commissionTotals` reescrito com CTEs `recs`/`pays` e UNION dos
`member_id`, para que quem só *recebeu* no período continue na tabela mesmo sem ganho
nele; `commissionPayments`, `recordCommissionPayment` e `reverseCommissionPayment` no
serviço; resolver com `@RequireAccess('fin-comissoes')` + `commissionRecord.read` na
leitura (com `scopeProfessionalFilter`) e `commissionPayment.write` na escrita.
`FinancialSummary.commissionsPaidTotal` é total novo; `receivedTotal` não foi tocado.

**Frontend** — colunas "Já pago" e "Em aberto" na tabela, botão "Registrar pagamento"
(valor já sugerido com o em aberto, data no `DateField` com calendário, forma de
pagamento, observação) e seção "Pagamentos no período" com estorno. O botão só aparece
para quem tem a permissão.

## Decisões

- **Tabela própria, não `cash_movements`.** `financialSummary` soma `received` de
  `cash_movements` sem filtrar `kind` (`financial.service.ts:92`); gravar a saída ali
  faria "Recebido" virar saldo e mudaria em silêncio um número que a usuária já lê.
- **Período é o do pagamento** (`paid_on`): pagar em janeiro o ganho de dezembro aparece
  em janeiro. Amarrar pagamento a competência seria a quitação item a item, recusada.
- **Estorno, não edição nem exclusão** — mesma regra de `contract_payments`.

## Verificação

- Integração `phase8-commission-payment.e2e.spec.ts`: **7/7** (pago/em aberto, estorno,
  quem só recebeu no período, validação de valor e de forma, a saída não mexe no
  "Recebido", profissional não registra pagamento, profissional só vê os próprios).
- Frontend `src/features/operations`: **71 arquivos, 523 testes**, inclusive os 5 novos de
  `comissoes-pagamento.test.tsx` e os 11 de `comissoes-page.test.tsx`.
- `tsc --noEmit` e `eslint` verdes nos dois apps.

## Armadilhas encontradas

- Permissão nova não basta no catálogo TS: ela é materializada em `role_permissions` por
  migration de seed — sem isso o resolver responde `FORBIDDEN`. Faltava também o `GRANT`
  para `sgs_app` na tabela nova.
- Nomes de índice colidiram com `contract_payments`; daí o prefixo `ix_compay_`.

## O que não entrou

- Quitar atendimento por atendimento (opção recusada no plano).
- Adiantamento/vale com saldo a descontar no mês seguinte.
- Pagamento em lote para várias profissionais de uma vez.
