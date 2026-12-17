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

### T6 (3ª rodada) — a comanda aparecia em dobro e sem data do atendimento
Caso real da Dulcilene Maria (staging): duas comandas no mesmo dia da lista, uma com
"Penteado social" (atendimento 17/12/2026) e outra com "Make & Penteado" (atendimento
06/03/2027), e a ficha parecendo ter mais comandas do que o banco tem.

- **Ficha:** `client-overview.ts` tira as comandas ABERTAS da linha do tempo; elas ficam só
  no bloco "Comandas abertas" do topo (o bloco do 261124-pkz não excluía a lista, então a
  mesma comanda contava duas vezes na mesma tela).
- **Lista de comandas:** coluna "Atendimento" com `serviceAt` (já vinha na API, a tela não
  usava). A lista filtra por `opened_at`, então comanda de serviço futuro cai no período de
  hoje sem nada que a distinga.
- **Fechamento:** `closeComandaTx` só conclui agendamento cujo DIA local seja <= o dia do
  fechamento. Fechar hoje uma comanda de serviço de março marcava o atendimento de março como
  concluído: virava "último atendimento" no futuro e entrava na contagem da ficha. Compara por
  dia (não por instante) para que fechar às 14h com atendimento às 14h30 do mesmo dia siga
  concluindo, que é o caso do balcão.
- verify: `quick-client-overview`, `quick-261217-exc`, `phase3-comanda-{close,reopen}`,
  `phase3-appointments-lifecycle`, `phase13-core-leaks-{ficha,agenda}`, `phase5-forecast`,
  `phase3-commission-records`, `phase{3,4}-financial-dashboard`, `phase4-bridal-schedule`,
  `phase91-bridal-assistant-ciclo` + vitest de `clients` e `operations`.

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

### T5 — item de acesso "Excluir comanda" (4ª rodada)
- `src/authz/access/access-catalog.ts`: item de ação `excluir-comanda` (grupo Financeiro,
  `requires: [comanda.delete]`, `managerPermissions: [comanda.delete]`, `grantable`), e o id
  em `NON_MENU_ACCESS_IDS`. Tirar `comanda.delete` de `fin-comandas.managerPermissions`:
  `fin-comandas` nasce ligado para todo papel que tem `comanda.read`, então aquele
  `managerPermissions` nunca era aplicado — era código morto.
- `src/authz/modules/module-catalog.ts`: `excluir-comanda` nos items do módulo `comanda`.
- `comandas.resolver.ts`: `@RequireAccess('excluir-comanda')` no lugar de `'fin-comandas'`,
  para que desligar o item realmente barre.
- `ComandaPage.tsx`: `useItemPermission('excluir-comanda', 'comanda.delete')` no lugar de
  `useHasPermission`.
- verify: `npx jest --config jest.config.ts src/authz`, integração
  `quick-261217-exc-excluir-comanda` (item concedido libera atendente, negado barra gerente),
  `phase10-access-guard`, `phase10-ops-access`, `phase13-module-guard` e vitest
  `comanda-excluir`.

## Fora do escopo
- Excluir comanda fechada (tem que reabrir antes — o fechamento é o que gera livro).
- Apagar fisicamente a comanda do banco.
- Excluir pela lista de comandas (só pela tela da comanda).
