# 261209-rec — Data do recebimento separada da do atendimento

**Pedido:** "na hora de lançar os pagamento ter a opção de quando aquele pagamento foi
lançado... pode ocorrer de tudo entrar para hoje e acabar bagunçando os lançamentos".

## Situação antes
A comanda já tinha UMA data (`closedOn`, quick 261124-k9b) e ela valia para tudo:
`comandas.closed_at` (faturamento), `commission_records.calculated_at`,
`cash_movements.occurred_at` e `comanda_payments.paid_at`. Atendimento de um dia com
dinheiro entrando em outro não tinha como ser representado.

Decisão do Daniel (09/12): separar atendimento × recebimento. O lançamento avulso no
Financeiro (entrada/saída manual) ficou **fora de escopo por hora**.

## Tarefas
1. `comanda-close-date.ts`: extrair `resolveDayInstant` e somar
   `resolveReceiveInstant(receivedOn, tz, fallback)` — sem data, o recebimento segue o
   atendimento (comportamento de antes); futura/inválida recusadas com
   `INVALID_RECEIVE_DATE` no campo `receivedOn`.
2. `comanda-close.ts`: `opts.receivedAt` / `opts.receivedBackdated`. Caixa
   (`payment_in`, `change_out`) e `comanda_payments.paid_at` passam a usar o
   recebimento; `closed_at` e a comissão seguem no atendimento.
3. `closeComanda(id, closedOn, receivedOn)` no SDL, resolver e service.
4. Frontend `PaymentPanel`: dois campos — "Data do atendimento" (faturamento e
   comissão) e "Data do recebimento" (caixa). Enquanto ninguém mexer, o recebimento
   acompanha o atendimento; depois de tocado, fica independente. Nenhuma das duas
   aceita data futura.
5. Testes: unidade do resolver, integração (atendimento D-2 + recebimento D-1) e
   painel de pagamento.
