# 261218-rfz — Refazer a agenda do evento com a IA

## O que mudou
Grupo de noivas › aba **Agenda do evento**, quando a agenda já está criada: acima da
tabela aparece "N atendimentos na agenda do evento." e o botão **Refazer agenda com IA**
(para quem não tem `bridal.aiSuggest`, só **Refazer agenda**). Ele abre um aviso dizendo
quantos atendimentos serão cancelados e o que fica de pé; confirmando, o servidor cancela
os agendamentos do evento e o painel volta ao estado de antes, com "Sugerir agenda IA" e
"Montar manualmente".

Backend:
- `cancelEventAppointmentsTx` (`bridal/bridal-schedule.ts`): cancela só `purpose: 'event'`
  com status cancelável, travando a agenda das profissionais envolvidas.
- `BridalService.resetEventSchedule`: grupo ativo → recusa se houver atendimento
  `completed` (`SCHEDULE_COMPLETED`) → cancela com o motivo "Refazer a agenda do evento"
  → recusa se não havia nada (`NO_EVENT_SCHEDULE`) → `rebuildTravelBlocksTx` →
  `syncContractCoverageTx` → auditoria `bridal.schedule.reset` → push
  `bridal.cancelled` (as profissionais são avisadas de que os horários caíram).
- `resetBridalEventSchedule(groupId: UUID!): BridalGroupPayload!`, com
  `@RequireAccess('NOIVAS_CONTRATOS')` e `@RequirePermission(bridal.write,
  appointment.write)`.

## Decisões
- **Por que o botão sumiu**: `AiSuggestionPanel` troca os botões pela tabela assim que o
  grupo tem qualquer agendamento de evento ativo. Não era regressão — era o estado final
  sem caminho de volta. O refazer é esse caminho.
- **Permissão igual à de agendar** (`bridal.write` + `appointment.write`), não a de
  cancelar grupo: é a mesma coisa que a pessoa já faz cancelando um a um na Agenda. Por
  isso o Atendente também vê o botão, só que com o rótulo sem "com IA" — ele não tem
  `bridal.aiSuggest` e vai cair no montar manualmente.
- **Tudo ou nada**: refazer uma linha só é mover/cancelar o atendimento na Agenda, que já
  existe. Aqui o grupo volta à estaca zero de propósito, que é o que a sugestão da IA
  precisa para recalcular.
- **O que não cai junto**: teste da noiva (`purpose: 'trial'`), cronograma do dia
  confirmado e o bloqueio 'acompanhamento' da assistente. Só os deslocamentos são
  refeitos, pelo caminho normal do `rebuildTravelBlocksTx`.
- **Atendimento concluído barra**: o evento já aconteceu; refazer apagaria história.
  Comanda fechada ou com pagamento continua barrando pelo erro do `releaseComandaTx`, e a
  mensagem do servidor aparece no bloco de erros do painel — o diálogo não fecha.
- **Cancelado, não apagado**: os agendamentos viram `cancelled` com motivo, como todo
  cancelamento do sistema; nada é removido do banco.

## Verificação
- `npx jest --config jest-integration.config.ts --runInBand phase4-bridal-reset-schedule`
  → 5 testes novos: cancela e zera a contagem (com deslocamentos apagados); o teste da
  noiva fica; `NO_EVENT_SCHEDULE` no grupo vazio e no segundo refazer seguido;
  `SCHEDULE_COMPLETED` com atendimento concluído; profissional recebe `ACCESS_DENIED`.
- `npx jest --config jest-integration.config.ts --runInBand phase4-bridal-schedule
  phase4-ai-schedule` → 19 testes, sem regressão.
- `npx vitest run src/features/bridal/__tests__/ai-suggestion-panel.test.tsx` → 8 testes,
  3 novos (refaz e chama o refetch; erro do servidor fica na tela e a tabela continua;
  rótulo do Atendente e ausência para Profissional).
- `npx vitest run src/features/bridal` → 23 arquivos, 193 testes.
- `npx tsc --noEmit` e `eslint` nos dois apps; documento da mutation validado contra o
  SDL (o codegen do CI precisa do backend no ar, então a checagem foi feita à mão).

## O que não entrou
- Refazer item a item ou remarcar só uma pessoa.
- Reaproveitar sinais e pagamentos: comanda com pagamento continua barrando o
  cancelamento, com a mensagem do servidor.
- Desfazer o cronograma do dia junto; ele continua confirmado.
- App Android e extensão do WhatsApp: nada muda.
