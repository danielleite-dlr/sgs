# 261217-exc — Excluir comanda

## Problema

Não existe como excluir uma comanda. Hoje ela só vira `cancelled` por tabela, quando o
último agendamento ligado a ela é cancelado na agenda (`releaseComandaTx`). Comanda aberta
por engano (walk-in, cliente errada) fica aberta para sempre, aparecendo na lista, na ficha
da cliente ("Comandas abertas") e na previsão de caixa.

## Decisão

**Excluir = cancelar (soft delete).** `status = 'cancelled'`, `cancelled_at`, `cancel_reason`.
Nada é apagado do banco: a comanda, seus itens e seu histórico continuam auditáveis e a
lista já tem o filtro "Canceladas". Hard delete quebraria a numeração (`C-AAAA-NNN`,
`comanda_sequences`) e deixaria movimentos de caixa/crédito órfãos.

Motivo obrigatório (3–400), como em reabrir/cancelar agendamento/remover desconto.

### Guardas (a implementação não pode bagunçar o resto)

| Situação | Comportamento |
|---|---|
| comanda não existe | `NOT_FOUND` |
| `status = 'closed'` | `COMANDA_CLOSED` — "Reabra a comanda antes de excluir." (senão faturamento, comissão, estoque e caixa ficariam gravados sob uma comanda excluída) |
| `status = 'cancelled'` | `COMANDA_ALREADY_CANCELLED` |
| tem pagamento lançado | `COMANDA_HAS_PAYMENTS` — "Remova os pagamentos antes de excluir." (mesma regra do cancelamento de agendamento) |
| tem agendamento `scheduled` ou `confirmed` | cancela o agendamento junto, com o mesmo motivo, pelo caminho da agenda (`cancelAppointmentTx`) — 2ª rodada, pedido do Daniel |
| tem atendimento `in_progress` ou `completed` | `COMANDA_HAS_ACTIVE_APPOINTMENTS` — encerrar atendimento é decisão da agenda, não do caixa |

Sinal (crédito do cliente) **não** é tocado: já é crédito da cliente — mesma decisão de
`releaseComandaTx` (D-03/D-15).

### Permissão

Permissão nova `comanda.delete`, padrão de Administrador e Gerente (mesmo nível de
`comanda.reopen`, que é a outra ação que desfaz). Entra em `managerPermissions` do item
`fin-comandas`, então quem ganha o item "Comandas" por pessoa também exclui.

## Tarefas

### T1 — permissão `comanda.delete`
- `src/authz/permissions.catalog.ts`: `COMANDA_DELETE`, em ADMIN e MANAGER.
- `src/authz/access/access-catalog.ts`: `fin-comandas.managerPermissions` += `COMANDA_DELETE`.
- `prisma/migrations/20261217140000_comanda_delete/migration.sql`: insere em `role_permissions`
  para ADMIN e MANAGER (`ON CONFLICT DO NOTHING`).
- verify: `npx jest --config jest.config.ts src/authz` (paridade do catálogo e papéis) e
  `psql -c "select role_id from role_permissions where permission='comanda.delete'"` com 2 linhas.

### T5 (2ª rodada) — agendamento não iniciado cai junto
- `comanda-delete.ts` reusa `cancelAppointmentTx` por agendamento `scheduled`/`confirmed`
  (mesmo motivo), grava o audit `appointment.cancel` de cada um e só então cancela a comanda;
  `in_progress`/`completed` bloqueiam com mensagem própria.
- `comandas.service.ts` enfileira o push `appointment.cancelled` depois do commit, como a agenda.
- Texto do diálogo e `refetchQueries: ['Comandas', 'Appointments']` no frontend.
- verify: specs unitário e de integração do quick + `phase3-appointments-lifecycle`,
  `phase3-visit`, `phase3-deposit-cancel`, `quick-261124-owd`, `phase4-bridal-schedule`.

### T2 — `deleteComandaTx` + serviço + resolver + SDL
- `src/comandas/comanda-delete.ts`: `deleteComandaTx` (lock FOR UPDATE, guardas da tabela
  acima, UPDATE do status, `recordAudit` `comanda.delete`).
- `src/comandas/comanda-delete.spec.ts`: unitário das guardas com `tx` dublê.
- `comandas.service.ts`: `delete(orgId, tenant, input)`.
- `comandas.resolver.ts`: `@Mutation('deleteComanda')` com `@RequireAccess('fin-comandas')`
  + `@RequirePermission(PERMISSIONS.COMANDA_DELETE)`.
- `src/graphql/schema/comandas.graphql`: `deleteComanda(input: DeleteComandaInput!): ComandaPayload!`
  e `input DeleteComandaInput { id: UUID!, reason: String! }`.
- verify: `npx jest --config jest.config.ts src/comandas` + `npx tsc --noEmit -p tsconfig.json`.

### T3 — integração
- `test/integration/quick-261217-exc-excluir-comanda.e2e.spec.ts`: atendente recusado;
  gerente exclui comanda aberta (status/cancelled_at/cancel_reason + audit_log);
  motivo vazio recusado; comanda com pagamento recusada; comanda com agendamento ativo
  recusada; comanda fechada recusada; segunda exclusão `COMANDA_ALREADY_CANCELLED`;
  comanda excluída some do faturamento e da lista "abertas".
- verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/quick-261217-exc-excluir-comanda.e2e.spec.ts`.

### T4 — frontend
- `api/comandas.api.ts`: `DeleteComandaMutation` + `DeleteComandaResult`.
- `components/comanda/DeleteComandaDialog.tsx`: diálogo com motivo (molde do `ReopenComandaDialog`).
- `pages/ComandaPage.tsx`: botão "Excluir comanda" no cabeçalho, só com `comanda.delete` e
  comanda aberta; ao excluir, volta para `/comanda` com toast.
- `operations-permissions.ts`: `comanda.delete` no espelho de ADMIN e MANAGER.
- verify: `npx vitest run src/features/operations` + `npx tsc --noEmit -p tsconfig.json`.

## Fora do escopo
- Excluir comanda fechada (tem que reabrir antes — o fechamento é o que gera livro).
- Apagar fisicamente a comanda do banco.
- Excluir pela lista de comandas (só pela tela da comanda).
