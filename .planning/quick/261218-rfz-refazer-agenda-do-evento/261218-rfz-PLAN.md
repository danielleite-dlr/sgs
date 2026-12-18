# 261218-rfz — Refazer a agenda do evento com a IA

**Pedido:** "em algum momento na aplicação tinha um botão de IA para planejamento do
cronograma, nunca mais vi esse botão (dentro de um grupo de noivas)" → "sim, adiciona
esse botão de refazer agenda com IA".

## Situação antes
O botão "Sugerir agenda IA" existe e está no ar; ele só vive no estado "grupo ainda sem
agenda". `AiSuggestionPanel` conta os agendamentos do grupo que não são teste e não estão
cancelados: havendo qualquer um, o painel devolve a tabela da agenda e não renderiza nem
"Sugerir agenda IA" nem "Montar manualmente". Foi o que aconteceu com a Noiva Maria
Patricia (17 agendamentos de evento).

Não há caminho de volta: confirmada a agenda, a única forma de pedir outra sugestão é
cancelar os agendamentos um a um na Agenda.

## Tarefas
1. Backend — `cancelEventAppointmentsTx` em `bridal/bridal-schedule.ts`: cancela só os
   agendamentos `purpose: 'event'` canceláveis do grupo (o teste e o bloqueio
   'acompanhamento' da assistente ficam), com trava por profissional como em
   `cancelGroupAppointmentsTx`, e devolve quantos cancelou.
   verify: `npx jest --config jest.config.ts src/bridal/bridal-reset-schedule.spec.ts`
2. Backend — `BridalService.resetEventSchedule(orgId, memberId, groupId)`: exige grupo
   ativo; recusa com `SCHEDULE_COMPLETED` se algum agendamento do evento já está
   `completed`; recusa com `NO_EVENT_SCHEDULE` se não há nada a refazer; cancela com o
   motivo "Refazer a agenda do evento", roda `rebuildTravelBlocksTx` e
   `syncContractCoverageTx`, grava auditoria `bridal.schedule.reset` e devolve o grupo.
   Comanda fechada ou com pagamento continua barrando (erro do `releaseComandaTx`).
   verify: idem tarefa 1
3. Backend — schema + resolver: `resetBridalEventSchedule(groupId: UUID!):
   BridalGroupPayload!`, com `@RequireAccess('NOIVAS_CONTRATOS')` e
   `@RequirePermission(BRIDAL_WRITE, APPOINTMENT_WRITE)`.
   verify: `npx tsc --noEmit -p tsconfig.json` em `apps/backend`
4. Frontend — `ResetBridalEventScheduleMutation` em `features/bridal/api/bridal.api.ts`.
5. Frontend — `AiSuggestionPanel`: no estado "já tem agenda", cabeçalho com o botão
   "Refazer agenda com IA" (só com `bridal.aiSuggest`, isto é Admin/Gerente) abrindo um
   `AlertDialog` que diz quantos agendamentos serão cancelados; ao confirmar, chama a
   mutation, mostra os erros do servidor no mesmo bloco de erros do painel e, dando
   certo, faz `onScheduled()` — o grupo volta sem agenda e os botões de sugestão
   reaparecem.
   verify: `npx vitest run src/features/bridal/__tests__/ai-suggestion-panel.test.tsx`
6. Tipos do frontend.
   verify: `npx tsc --noEmit -p tsconfig.json` em `apps/frontend`

## Fora de escopo
- Refazer só uma linha da agenda: o botão é tudo ou nada.
- Reaproveitar os sinais já cobrados: ao cancelar, a comanda volta como está hoje
  (comanda com pagamento barra o cancelamento e o aviso vem do servidor).
- Teste da noiva (`purpose: 'trial'`) não é tocado.
- Cronograma do dia confirmado continua valendo; não é desfeito junto.
