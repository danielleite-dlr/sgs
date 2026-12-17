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

## 3ª rodada — a comanda em dobro e a data do atendimento

Investigação de um caso real no staging (Dulcilene Maria): a ficha parecia mostrar mais
comandas do que existiam e duas comandas apareciam juntas na lista de hoje. O banco tinha
duas comandas, corretas — uma de serviço de 17/12/2026 e outra de 06/03/2027. Três ajustes
saíram daí.

7. **Comanda aberta sai da linha do tempo da ficha.** O bloco "Comandas abertas" (261124-pkz)
   e a lista do histórico mostravam a MESMA comanda aberta, na mesma tela: duas entradas para
   um registro. Agora a linha do tempo traz só comandas fechadas; a aberta fica no bloco, que
   é onde se age sobre ela. O "Atendimento em aberto" continua na lista — esse não duplica.
8. **Coluna "Atendimento" na lista de comandas.** A lista filtra por `opened_at` (quando a
   comanda foi aberta), então uma comanda de serviço futuro aparece no período de hoje. O
   campo `serviceAt` já vinha na API desde o 261124-k9b e a tela não usava. Comanda sem
   agendamento mostra "—".
9. **Fechar não conclui atendimento de outro dia.** `closeComandaTx` marcava TODOS os
   agendamentos da comanda como `completed`, sem olhar a data: fechar hoje uma comanda de
   serviço de março marcava o atendimento de março como realizado — a ficha mostrava "último
   atendimento" numa data futura e contava um atendimento que não aconteceu. Agora só conclui
   quem tem DIA local <= o dia do fechamento. A comparação é por dia, não por instante, de
   propósito: fechar às 14h um atendimento das 14h30 do mesmo dia é o caso normal do balcão e
   segue concluindo. O `tz` da organização passou a ser argumento de `closeComandaTx`.

   Contrapartida assumida: agendamento de dia posterior numa comanda já fechada fica como
   `scheduled` e não tem como ser concluído sem reabrir e fechar a comanda de novo. É o preço
   de não registrar atendimento que não aconteceu, e cai no mesmo estado "atendimento passado
   em aberto" que a ficha já sabe mostrar.

## 4ª rodada — item de acesso "Excluir comanda"

Pergunta do Daniel: "qualquer perfil pode excluir comanda?". Medindo com `resolveAccess` em
vez de ler o catálogo, apareceu que a resposta que eu tinha dado estava errada. `fin-comandas`
exige só `comanda.read`, que Atendente e Profissional já têm pelo papel, então o item nasce
ligado — e `access-resolve.ts` trata override igual ao padrão como no-op
(`if (override === defaultEnabled) override = undefined`). Resultado: `managerPermissions` de
`fin-comandas` nunca era aplicado e a linha `comanda.delete` que eu tinha posto lá era código
morto. Medido:

| papel | `defaultEnabled` de fin-comandas | com override ligado | `comanda.delete` |
|---|---|---|---|
| ATTENDANT | true | DEFAULT (no-op) | false |
| PROFESSIONAL | true | DEFAULT (no-op) | false |
| MANAGER | true | DEFAULT | true (vem do papel) |

É a mesma armadilha que o quick 261217-cct já tinha resolvido para contratos, e a saída é a
mesma: um **item de ação** desligado por padrão, cujo `requires` não é satisfeito por nenhum
papel que não deva excluir. Criado `excluir-comanda` (grupo Financeiro, `grantable`,
`managerPermissions: [comanda.delete]`), posto em `NON_MENU_ACCESS_IDS` e nos items do módulo
`comanda`. O resolver passou a exigir `@RequireAccess('excluir-comanda')` — porteiro único,
para que desligar o item realmente barre — e a `ComandaPage` passou a usar
`useItemPermission('excluir-comanda', 'comanda.delete')`.

Com isso: Admin e Gerente continuam excluindo por padrão (e o Admin pode **negar** o item a um
gerente); Atendente e Profissional passam a poder excluir quando o Admin liga o item na pessoa,
em Perfis de acesso. A tela de Perfis monta a lista a partir de `myAccess`, então o item novo
aparece sozinho, sem espelho no frontend.

## Verificação

- `npx jest --config jest.config.ts` — 88 suítes, 1072 testes, todos passando (11 do
  `comanda-delete.spec.ts`).
- 3ª rodada: `quick-client-overview` (comanda aberta fora da linha do tempo),
  `quick-261217-exc` (fechar conclui o do dia e não o de março), vitest
  `comanda-list-page` (coluna Atendimento, e "—" sem agendamento) e `client-situation`
  (a comanda aberta aparece uma vez só na tela). Regressão do fechamento:
  `phase3-comanda-{close,reopen}`, `phase3-appointments-lifecycle`,
  `phase13-core-leaks-{ficha,agenda}`, `phase5-forecast`, `phase3-commission-records`,
  `phase{3,4}-financial-dashboard`, `phase4-bridal-schedule`,
  `phase91-bridal-assistant-ciclo` — 110 testes verdes.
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

- 4ª rodada: `npx jest --config jest.config.ts` — 88 suítes, 1080 testes (os 8 novos de
  `access-resolve.spec.ts`/`access-catalog.spec.ts`); `npx vitest run` na suíte inteira do
  frontend — 206 arquivos, 1538 testes; `npx tsc --noEmit` nos dois apps; integração
  `quick-261217-exc-excluir-comanda` com 10 testes (o novo prova que o item concedido libera a
  atendente e que negá-lo barra o gerente, com `member_access_overrides` limpo no `afterEach`),
  mais `phase10-access-guard`, `phase10-ops-access`, `phase13-module-guard` e
  `phase13-modules-schema` — 33 testes verdes.

## Fora do escopo / achados

- Excluir comanda **fechada** continua exigindo reabrir antes (o fechamento é o que gera livro).
- Não há exclusão pela lista de comandas, só pela tela da comanda.
- **Achado alheio ao quick:** `test/integration/phase10-access-guard.e2e.spec.ts` esperava
  24 itens em `myAccess`; o quick 261217-cct (commit d1bd36c) acrescentou o item
  `criar-contrato` e passaram a ser 25, deixando a suíte vermelha. Corrigido aqui (a contagem
  não depende desta mudança: nenhum item de acesso novo foi criado).
- **Contagem de `myAccess`:** `phase10-access-guard` passou de 25 para 26 itens com o
  `excluir-comanda`. Para Profissional os ligados continuam 9 — o item novo nasce desligado,
  que é o ponto dele.
