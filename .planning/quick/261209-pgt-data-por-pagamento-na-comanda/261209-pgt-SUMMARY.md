# 261209-pgt — Resumo

- **A data agora é da linha de pagamento**, não da comanda: `addComandaPayment` recebe
  `paidOn` (YYYY-MM-DD no fuso da org, padrão hoje, não futura) e grava
  `comanda_payments.paid_at`. No fechamento, cada `payment_in` entra no caixa com a data
  da sua linha — crédito de 01/12 e dinheiro de 09/12 na mesma comanda caem em dias
  diferentes.
- Troco sai no dia do último pagamento em dinheiro.
- `closeComanda` volta a ter só `closedOn` (atendimento: `closed_at` e comissão). O
  `receivedOn` do 261209-rec foi removido — durou um dia e não resolvia o caso real.
- Erro próprio `INVALID_PAYMENT_DATE` no campo `paidOn`, validado antes das regras de
  valor para apontar o campo que a pessoa errou.
- Frontend: "Data do pagamento" no formulário de lançar (padrão = dia do atendimento,
  com o aviso "Caixa entra em DD/MM"), o botão "Usar crédito do cliente" usa a mesma
  data, e o bloco de fechamento ficou só com "Data do atendimento", avisando que o caixa
  segue a data de cada pagamento. A lista mostra a data gravada de cada linha.
- Limitação conhecida: para corrigir a data de uma linha já lançada, remover e lançar de
  novo.
- Testes: backend unidade 1031 ok; integração phase3-comanda-close 14 ok (3 casos novos:
  pagamentos em dias diferentes, troco, data futura recusada); frontend painel 42 ok.
  tsc e eslint limpos nos dois apps.
