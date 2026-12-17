# 261217-exc — Excluir comanda — SUMMARY

## O que mudou

Nova ação **Excluir comanda** na tela da comanda. Excluir é **cancelar (soft delete)**:
`status = 'cancelled'`, `cancelled_at` e `cancel_reason`, com motivo obrigatório e registro
em `audit_log` (`comanda.delete`). Nada sai do banco.

### Backend
- `src/comandas/comanda-delete.ts` — `deleteComandaTx`: trava a linha (`FOR UPDATE`), valida
  as guardas, grava o status e audita. `src/comandas/comanda-delete.spec.ts` cobre as guardas.
- `src/comandas/comandas.service.ts` — `delete()` (fora do `mutate` genérico, para poder
  responder `COMANDA_CLOSED` / `COMANDA_ALREADY_CANCELLED` em vez de `COMANDA_NOT_OPEN`).
- `src/comandas/comandas.resolver.ts` + `src/graphql/schema/comandas.graphql` —
  `deleteComanda(input: DeleteComandaInput!)`, com `@RequireAccess('fin-comandas')` e
  `@RequirePermission(PERMISSIONS.COMANDA_DELETE)`.
- Permissão `comanda.delete` em `permissions.catalog.ts` (ADMIN e MANAGER),
  `module-catalog.ts` (módulo "Comanda e caixa") e `access-catalog.ts`
  (`fin-comandas.managerPermissions`).
- `prisma/migrations/20261217140000_comanda_delete/` — só o INSERT em `role_permissions`
  (ADMIN, MANAGER). Status `cancelled` e colunas de cancelamento já existiam desde a fase 3.

### Frontend
- `components/comanda/DeleteComandaDialog.tsx` — diálogo com motivo (molde do
  `ReopenComandaDialog`), erro do servidor dentro do diálogo.
- `pages/ComandaPage.tsx` — botão "Excluir comanda" no cabeçalho, só com `comanda.delete` e
  comanda aberta; ao excluir, toast e volta para `/comanda`.
- `api/comandas.api.ts`, `operations-permissions.ts` — mutação e espelho da permissão.

## Decisões

1. **Soft delete, não DELETE.** Apagar de verdade furaria a numeração (`C-AAAA-NNN` vem de
   `comanda_sequences`, que não recua) e deixaria movimentos de caixa/crédito do sinal
   apontando para nada. O status `cancelled` já existia (era preenchido só pelo cancelamento
   de agendamento) e a lista de comandas já tem o filtro "Canceladas" — a exclusão reaproveita
   o caminho que o sistema já conhece.
2. **Só comanda aberta, sem pagamento.** `closed` → `COMANDA_CLOSED` ("Reabra a comanda antes
   de excluir"), porque o fechamento já gravou faturamento, comissão, estoque e caixa; com
   pagamento → `COMANDA_HAS_PAYMENTS`.
3. **Agendamento não iniciado cai junto (2ª rodada).** A 1ª versão bloqueava qualquer
   agendamento ligado e mandava cancelar na agenda; na prática isso era um beco para a comanda
   que nasceu da agenda, que é o caso comum. Agora: `scheduled` e `confirmed` são cancelados
   junto, com o mesmo motivo, pelo mesmo caminho da agenda (`cancelAppointmentTx` →
   `releaseComandaTx`), cada um com seu audit `appointment.cancel` e com o push
   `appointment.cancelled` depois do commit, igual ao cancelamento pela agenda.
   `in_progress` e `completed` continuam bloqueando (`COMANDA_HAS_ACTIVE_APPOINTMENTS`):
   encerrar atendimento é decisão da agenda, não do caixa. Agendamento já cancelado não entra
   na conta nem é tocado de novo.
4. **Permissão própria `comanda.delete`**, no nível de `comanda.reopen` (a outra ação que
   desfaz): Administrador e Gerente. Atendente só por ajuste de acesso, via o item "Comandas".
5. **Sinal não é tocado**: já é crédito da cliente (D-03/D-15).
6. **Itens ficam no banco.** A comanda cancelada guarda itens, desconto e histórico; todas as
   consultas de dinheiro filtram por status (`closed` no faturamento/ficha, `open` na previsão
   e no reaproveitamento de comanda), então a comanda excluída some sozinha dos relatórios.

## Verificação

- `npx jest --config jest.config.ts` — 88 suítes, 1072 testes, todos passando (11 do
  `comanda-delete.spec.ts`).
- `npx jest --config jest-integration.config.ts --runInBand quick-261217-exc-excluir-comanda` —
  8 testes: atendente recusado; gerente exclui com motivo + auditoria; motivo obrigatório e
  segunda exclusão recusada; pagamento bloqueia até ser removido; agendamento `scheduled` e
  `confirmed` caem junto (status, motivo, autor e os dois audits na ordem); `in_progress`
  bloqueia sem mexer na agenda e libera quando volta a `scheduled`; agendamento já cancelado
  não impede nem é reescrito; comanda fechada pede reabertura e, depois de excluída, sai do
  faturamento e da lista de abertas.
- Integração de regressão: `phase3-comanda-{open,close,reopen,payments}`,
  `phase3-appointments-lifecycle`, `phase3-visit`, `phase3-deposit-cancel`,
  `quick-261124-owd-comanda-unica`, `phase4-bridal-schedule`, `phase10-access-guard`,
  `phase10-ops-access`, `phase13-module-guard`, `phase13-modules-schema`,
  `phase3-rls-rbac` — verdes.
- `npx vitest run src/features/operations` — 69 arquivos, 505 testes.
- `npx tsc --noEmit` nos dois apps.
- `prisma migrate deploy` aplicado no Postgres de dev; `role_permissions` com
  `comanda.delete` para ADMIN e MANAGER.

## Fora do escopo / achados

- Excluir comanda **fechada** continua exigindo reabrir antes (o fechamento é o que gera livro).
- Não há exclusão pela lista de comandas, só pela tela da comanda.
- **Achado alheio ao quick:** `test/integration/phase10-access-guard.e2e.spec.ts` esperava
  24 itens em `myAccess`; o quick 261217-cct (commit d1bd36c) acrescentou o item
  `criar-contrato` e passaram a ser 25, deixando a suíte vermelha. Corrigido aqui (a contagem
  não depende desta mudança: nenhum item de acesso novo foi criado).
