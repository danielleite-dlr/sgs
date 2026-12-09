---
quick_id: 261209-dur
type: quick
status: done
date: 2026-12-09
---

# Quick 261209-dur: Ajustar a duração de um atendimento já agendado

## O pedido
Atendente, gerente e administrador precisam encurtar ou esticar um atendimento já marcado —
o serviço é de 1h, mas naquele dia cabe em 30 ou 40 minutos.

Na hora de agendar a duração já era escolhida (campo "Duração (min)" da visita). Depois de
criado, nada mudava o fim: `moveAppointment` existe só para arrastar e **preserva** a duração.
Encurtar exigia cancelar e remarcar.

## O que mudou

### Regra (backend)
- `appointment-duration.ts`: faixa de 5 a 720 minutos (12h), qualquer inteiro — 40 min não é
  múltiplo da grade de 30, e a grade desenha o cartão por minuto, então não precisa ser.
  Fora da faixa: `INVALID_DURATION` no campo `durationMinutes`.

### `moveAppointmentTx` também redimensiona
- `professionalId` e `startsAt` passaram a ser opcionais: sem eles valem os do agendamento lido
  **dentro do lock**, nunca um valor lido antes. `durationMinutes` troca só o fim.
- Quem muda a duração passa pelas mesmas guardas do arrasto, sem duplicá-las: status movível,
  agendamento preso a cronograma de noiva, `assertSlotFree` (ignorando o próprio) e as regras
  do cronograma. Esticar sobre o próximo atendimento ou sobre um bloqueio é recusado e nada muda.

### Mutation
- `updateAppointmentDuration(input: { id, durationMinutes, timelineOverride })` →
  `AppointmentPayload`, com `@RequireAccess('agenda')` + `@RequirePermission(APPOINTMENT_WRITE)`.
  Admin, Gerente e Atendente já têm essa permissão pelo papel: o pedido foi atendido sem tocar
  no catálogo de permissões.

### Painel de detalhes do agendamento
- Nova linha "Duração" (`40 min`, `1h`, `1h30`).
- Com permissão de escrita e status ainda de pé (agendado/confirmado/em atendimento), o painel
  abre o ajuste: atalhos 30/40/45/60/90, campo em minutos e "Salvar duração". A dica mostra o
  novo fim antes de salvar ("Termina às 10:40.").
- Erro do servidor vira toast e o painel fica aberto para corrigir; sucesso recarrega a agenda.

## Decisões
- **D-01**: o ajuste mexe só no fim. A hora de início continua sendo o arrasto na grade — duas
  formas de mover a mesma coisa confundem mais do que ajudam.
- **D-02**: reusar `moveAppointmentTx` em vez de um caminho novo. Toda guarda de agenda (slot,
  bloqueio, cronograma de noiva, status) vale para o redimensionamento de graça.
- **D-03**: sem permissão nova. As três funções do pedido já têm `appointment.write`; criar um
  item de acesso só para isso daria mais tela de configuração e nenhum ganho.
- **D-04**: duração mínima de 5 min e máxima de 12h, minutos livres. 40 min é o caso real do
  pedido; exigir múltiplo de 30 (a grade) ou de 15 mataria exatamente o que ele pede.
- **D-05**: atendimento concluído ou cancelado não muda de duração (mesma lista do arrasto):
  depois de fechado, o que vale é a comanda.

## Verificação
- `appointment-duration.spec.ts` (backend, 4 casos): faixa, extremos, texto numérico, recusas.
- `phase3-appointments-move.e2e.spec.ts` (+7 casos, 19 no total, todos verdes): a atendente
  encurta 60→40 sem mexer no início, estica para 90, `SLOT_TAKEN` ao invadir o próximo (e nada
  muda no banco), `INVALID_DURATION` fora da faixa, `INVALID_STATUS` em concluído/cancelado,
  `TIME_BLOCKED` sobre bloqueio e `NOT_FOUND`.
- `appointment-duration.test.ts` (frontend, 6 casos): entrada, rótulo, intervalo, status.
- `appointment-duration-dialog.test.tsx` (7 casos): duração atual no painel, atalho de 40 min
  preenchendo e avisando o fim, salvar com os minutos digitados, erro do servidor em toast com
  o painel aberto, fora da faixa não salva, sem permissão/concluído não mostra o ajuste.
- `tsc --noEmit` nos dois apps.

## Não entrou
- Redimensionar arrastando a borda do cartão na grade: dá para fazer depois reusando a mesma
  mutation, mas é ruim no celular, que é onde a recepção mais usa.
- Mudar a duração padrão do serviço: isso é no catálogo, e o pedido é sobre o dia.
