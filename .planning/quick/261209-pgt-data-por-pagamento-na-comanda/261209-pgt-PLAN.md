# 261209-pgt — Data por pagamento na comanda

**Pedido (com print):** "Se eu tenho um pacote já adicionado na data 01/12 e eu quero add
um pagamento hoje 09/12, ao alterar a data altera a data de tudo."

## Situação antes
O quick 261209-rec tinha dado UMA "Data do recebimento" para a comanda inteira. O caso
real mostrou que não serve: na mesma comanda convivem crédito de um pacote pago em
01/12 e dinheiro recebido em 09/12. Mexer no campo movia as duas linhas.

Decisão: a data vai para a LINHA de pagamento (era a opção "data por forma de
pagamento", recusada antes de o caso aparecer). O campo global de recebimento sai.

## Tarefas
1. `comanda-close-date.ts`: `resolveReceiveInstant` → `resolvePaymentInstant`
   (`INVALID_PAYMENT_DATE`, campo `paidOn`).
2. `addComandaPayment(input.paidOn)`: grava `comanda_payments.paid_at` no dia escolhido
   (padrão hoje, não futura). Validado antes das regras de valor, para o erro apontar o
   campo certo.
3. `closeComandaTx`: cada `payment_in` entra no caixa com o `paid_at` da sua linha; o
   troco sai no dia do último pagamento em dinheiro. Acaba a reescrita em bloco do
   `paid_at` e o `receivedAt`.
4. `closeComanda(id, closedOn)`: volta a ter só a data do atendimento (faturamento e
   comissão).
5. Frontend: o formulário de lançar pagamento ganha "Data do pagamento" (padrão = dia do
   atendimento), o botão de crédito usa a mesma data, e o bloco de fechamento fica só com
   "Data do atendimento".
6. Testes: unidade do resolver, integração (Pix em 18/11 + dinheiro hoje na mesma
   comanda, troco, data futura) e painel.

## Fora de escopo
Editar a data de uma linha já lançada: para corrigir, remover e lançar de novo.
