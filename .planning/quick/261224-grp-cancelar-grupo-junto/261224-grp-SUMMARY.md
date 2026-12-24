# 261224-grp — Cancelar o contrato cancela o grupo

## O que mudou

**`apps/backend/src/contracts/payments/contract-payments.ts`** (`cancelContractTx`)

- Antes de mexer na agenda, decide se o grupo cai junto: cai quando não resta no grupo
  nenhum contrato fora de `cancelled` além deste **e** o grupo está `active`.
- Caindo junto, `cancelGroupAppointmentsTx` roda **sem** `contractId`, ou seja, cancela a
  agenda inteira do grupo, como já fazia o botão "Cancelar grupo"; os deslocamentos somem
  nos dois casos e `rebuildTravelBlocksTx` não roda (grupo cancelado não tem o que
  recompor).
- Depois de cancelar o contrato, grava `status: 'cancelled'`, `cancelledAt` e
  `cancelReason` no `BridalGroup` e registra auditoria `bridal.cancel` com
  `{ cancelledAppointments, viaContractId }`. A auditoria `contract.cancel` ganhou
  `cancelledGroup`.

**`apps/frontend/.../components/CancelContractDialog.tsx`** — o aviso passou de "Os
agendamentos vinculados ao contrato serão cancelados" para "O grupo de noivas e os
agendamentos dele também serão cancelados".

O botão "Excluir definitivamente" já existia na tela do grupo e continua manual.

## Decisões

- **Excluir não entra no automático**, como ficou combinado na pergunta.
  `purge_bridal_group` apaga contrato, parcelas, pagamentos, movimentos de caixa e comandas
  do grupo: a multa retida e a devolução que o próprio cancelamento acabou de lançar
  sumiriam com ele, e não sobraria histórico nenhum do contrato que existiu.
- **A agenda inteira do grupo é cancelada**, inclusive das acompanhantes avulsas que o
  contrato não cobria (D-19 valia para o contrato cancelado sozinho). É o que o botão
  manual sempre fez, e é o passo que a pessoa faria logo em seguida.
- **Sem cancelar o grupo quando há outro contrato vivo nele**, para não derrubar um evento
  por causa de um contrato entre dois.

## Verificação

- `npx jest --config jest.config.ts src/contracts src/bridal` → **26 arquivos / 314 testes**
- `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-contract-cancel.e2e.spec.ts test/integration/phase4-bridal-group.e2e.spec.ts` → **23/23**
- `npx playwright test tests/noivas-contrato.spec.ts` → **9/9**
- `tsc` e `eslint` limpos no backend e no frontend

## O que não entrou

- Exclusão automática do grupo; qualquer mudança em `purge_bridal_group`.
- **Reativar um grupo cancelado**: não existe essa mutation hoje, então cancelar o contrato
  passou a ser um caminho sem volta pelo sistema — para refazer o contrato do mesmo evento é
  preciso excluir o grupo e cadastrar de novo. Fica anotado como candidato a próximo quick.
