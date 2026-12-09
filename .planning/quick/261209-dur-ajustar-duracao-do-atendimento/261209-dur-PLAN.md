---
quick_id: 261209-dur
type: quick
files_modified:
  - apps/backend/src/appointments/appointment-duration.ts
  - apps/backend/src/appointments/appointment-duration.spec.ts
  - apps/backend/src/appointments/appointment-move.ts
  - apps/backend/src/appointments/appointments.service.ts
  - apps/backend/src/appointments/appointments.resolver.ts
  - apps/backend/src/graphql/schema/appointments.graphql
  - apps/backend/test/integration/phase3-appointments-move.e2e.spec.ts
  - apps/frontend/src/features/operations/api/appointments.api.ts
  - apps/frontend/src/features/operations/components/calendar/AppointmentDetailsDialog.tsx
  - apps/frontend/src/features/operations/lib/appointment-duration.ts
  - apps/frontend/src/features/operations/__tests__/appointment-duration.test.ts
  - apps/frontend/src/features/operations/__tests__/appointment-duration-dialog.test.tsx
---

# Quick 261209-dur: Ajustar a duração de um atendimento já agendado

Pedido (09/12): atendente, gerente e administrador precisam encurtar ou esticar o tempo de um
atendimento já marcado — o serviço é de 1h, mas naquele dia cabe em 30 ou 40 minutos.

Hoje a duração só pode ser escolhida na hora de agendar (campo "Duração (min)" da visita). Depois
de criado, nada muda o fim: `moveAppointment` existe só para arrastar e **preserva** a duração.

## Tarefa 1 — regra da duração (pura)
- `appointment-duration.ts`: `MIN_DURATION_MINUTES = 5`, `MAX_DURATION_MINUTES = 720` e
  `parseDurationMinutes(value)` devolvendo `{ minutes }` ou `SchedulingError`
  (`INVALID_DURATION`, campo `durationMinutes`).
- Aceita qualquer inteiro na faixa (40 min é um caso real do pedido; a grade de 30 min desenha
  o cartão por minuto, então não precisa de múltiplo).
- verify: `appointment-duration.spec.ts`.

## Tarefa 2 — `moveAppointmentTx` também redimensiona
- `professionalId` e `startsAt` passam a ser opcionais: sem eles, valem os do agendamento lido
  **dentro do lock** (nada de ler antes e sobrescrever com valor velho).
- Novo `durationMinutes`: fim = início + minutos.
- Quem só muda a duração continua passando por tudo que o arrasto já passa: status movível,
  agendamento preso a cronograma de noiva, slot livre (`assertSlotFree` ignora o próprio) e
  as regras do cronograma.
- verify: integração.

## Tarefa 3 — mutation `updateAppointmentDuration`
- `appointments.graphql`: `updateAppointmentDuration(input: UpdateAppointmentDurationInput!)`
  com `id`, `durationMinutes: Int!` e `timelineOverride` opcional; devolve `AppointmentPayload`.
- Resolver com `@RequireAccess('agenda')` + `@RequirePermission(APPOINTMENT_WRITE)`: Admin,
  Gerente e Atendente já têm essa permissão pelo papel — atende o pedido sem mexer no catálogo.
- `appointments.service.ts`: valida os minutos, chama `moveAppointmentTx` e devolve o
  agendamento atualizado.
- verify: `phase3-appointments-move.e2e.spec.ts` — encurta 60→40, rejeita duração fora da faixa,
  rejeita quando passa a invadir o atendimento seguinte, e atendente consegue ajustar.

## Tarefa 4 — editar a duração no detalhe do agendamento
- `AppointmentDetailsDialog.tsx`: a linha "Data e hora" mostra a duração (`09:00 às 10:00 ·
  60 min`) e, com permissão de escrita e status movível, abre o ajuste: atalhos 30/40/45/60/90
  min, campo em minutos e "Salvar".
- Erro do backend vira toast e o painel continua aberto para corrigir; sucesso recarrega a agenda.
- verify: `appointment-duration-dialog.test.tsx` (atalho preenche, salva com os minutos digitados,
  erro do servidor aparece, sem permissão não mostra o ajuste).
