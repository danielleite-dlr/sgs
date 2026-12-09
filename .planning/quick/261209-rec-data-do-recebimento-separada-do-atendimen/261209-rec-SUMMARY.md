# 261209-rec — Resumo

- `closeComanda(id, closedOn, receivedOn)`: **duas datas locais** (fuso da org,
  nenhuma futura). `closedOn` = atendimento → `comandas.closed_at` e
  `commission_records.calculated_at`. `receivedOn` = recebimento →
  `cash_movements.occurred_at` e `comanda_payments.paid_at`.
- Sem `receivedOn` nada muda em relação a antes: o dinheiro segue o atendimento
  (261124-k9b preservado, testes antigos passando sem alteração).
- Recebimento pode ser antes (adiantado) ou depois (pago depois) do atendimento.
  Recebimento "hoje" não mexe no `paid_at` das linhas de pagamento.
- `resolveReceiveInstant` ao lado de `resolveCloseInstant`, com o miolo comum em
  `resolveDayInstant`. Erro próprio: `INVALID_RECEIVE_DATE` / campo `receivedOn`.
  As mensagens do `closedOn` passaram de "fechamento" para "atendimento".
- `PaymentPanel`: dois campos lado a lado com aviso de destino — "Faturamento e
  comissão entram em DD/MM" e "Caixa entra em DD/MM". O recebimento acompanha o
  atendimento até alguém mexer nele.
- Cada linha da lista de pagamentos mostra a sua data (DD/MM/AAAA) abaixo da forma:
  com a comanda aberta é o dia do lançamento; fechada, a data do recebimento (o
  fechamento reescreve o `paid_at`). Sem data utilizável não mostra nada.
- Fora de escopo por decisão do Daniel: lançamento avulso (entrada/saída manual) no
  Financeiro.
- Testes: backend unidade 1032 ok (5 casos novos do resolver); integração 14 suítes /
  125 testes ok, com 3 casos novos em phase3-comanda-close; frontend payment-panel 15
  ok (2 casos novos). tsc e eslint limpos nos dois apps.
