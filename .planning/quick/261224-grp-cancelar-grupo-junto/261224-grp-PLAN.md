# 261224-grp — Cancelar o contrato cancela o grupo

**Pedido:** "quando eu cancelar um contrato automaticamente já deve cancelar o grupo e
exclui-lo". Na pergunta de confirmação, a escolha foi **cancelar o grupo na hora e deixar
o botão de excluir definitivamente** na tela do grupo, em vez de apagar tudo sozinho.

## O que estava acontecendo

`cancelContractTx` cancelava só os agendamentos do contrato e deixava o grupo `active`.
Para tirar o evento da agenda era preciso um segundo passo manual ("Cancelar grupo"), que
só aceita grupo com contrato já cancelado — ou seja, o único caminho possível depois do
cancelamento do contrato, feito à mão.

## Tarefas

1. `cancelContractTx` cancela o grupo quando não resta contrato vivo nele: status
   `cancelled`, `cancelledAt`, `cancelReason` e auditoria `bridal.cancel`. Os agendamentos
   cancelados passam a ser os do grupo inteiro (como no caminho manual), e os
   deslocamentos não são recompostos.
   verify: `npx jest --config jest.config.ts src/contracts src/bridal`
2. Integração: cancelar o contrato deixa o grupo `cancelled` e o diálogo de cancelar grupo
   some da tela.
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/phase19-contract-cancel.e2e.spec.ts`
3. Frontend: a tela do grupo já traz "Excluir definitivamente"; conferir que o botão
   "Cancelar grupo" (só com grupo ativo) some sozinho e que o aviso do diálogo de cancelar
   contrato diz que o grupo vai junto.
   verify: `npx vitest run src/features/bridal src/features/contracts`

## Decisões

- **Excluir continua manual.** `purge_bridal_group` apaga contrato, parcelas, pagamentos,
  movimentos de caixa e comandas do grupo: a multa retida e a devolução que o próprio
  cancelamento acabou de lançar sumiriam com ele. O botão fica na tela do grupo.
- **Só cancela o grupo se não sobrar contrato não cancelado nele**, para um grupo com dois
  contratos não ir embora junto com o primeiro.

## Fora de escopo

- Exclusão automática do grupo; mudanças em `purge_bridal_group`.
