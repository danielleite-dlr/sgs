# 261217-dat — Mudar a data de um atendimento já agendado

## O que mudou
- **Tela**: bloco "Mudar a data" no painel de detalhes do agendamento, ao lado do ajuste
  de duração — campo dd/mm/aaaa com calendário, caixa "Levar os outros atendimentos
  desta comanda no mesmo dia" (marcada por padrão) e a lembrança de que a hora e a
  profissional não mudam. Aparece com as mesmas condições da duração: quem pode escrever
  na agenda e atendimento ainda movível.
- **API**: `changeAppointmentDate(input: { id, date, wholeVisit })`, com
  `@RequireAccess('agenda')` e `appointment.write`, como o `moveAppointment`.
- **Serviço**: `AppointmentsService.changeDate` calcula o novo início pelo dia local da
  empresa e passa cada atendimento por `moveAppointmentTx` — o mesmo caminho do arrasto,
  então herda slot livre, status movível, cronograma da noiva e a trava por profissional.
  Log `appointment.date` com de/para.
- **Comanda** (`comanda-rebind.ts`): quando o dia muda e **nada fica para trás**, a
  comanda viaja junto, mesmo código. Quando sobra atendimento no dia de origem, o que
  mudou sai da comanda e entra na comanda da cliente no dia de destino — reaproveita a
  aberta (quick 261124-owd) ou abre uma —, levando os itens e recalculando os dois totais.
- **Data local** (`appointment-date.ts`): `sameLocalTimeOn` mantém a hora local em outro
  dia, com duas passadas de deslocamento para não errar em fuso com horário de verão.
  `tzOffsetMs` passou a ser exportado de `comanda-close-date.ts` em vez de duplicado.

## Decisões
- **A visita inteira por padrão.** A comanda é uma por cliente por dia (261124-owd) e a
  data do fechamento sai do dia do atendimento (261124-k9b): mover um atendimento
  sozinho deixaria a comanda com itens em dois dias. Levar a visita junto é o caso
  comum (a cliente vem no sábado, não na sexta) e mantém o código da comanda.
- **O remanejo roda ANTES de mover.** A busca pela comanda do dia de destino precisa
  enxergar o atendimento ainda no dia antigo, senão acharia a própria comanda de origem
  e o atendimento ficaria onde estava.
- **Comanda com pagamento não se divide**: tirar um item faria o total cair abaixo do
  que já foi pago. A mensagem oferece a saída (remover o pagamento ou levar a visita
  junto). Comanda fechada pede reabertura, como no cancelamento.
- **Só a data.** A hora continua pelo arrasto na grade do dia; misturar as duas coisas
  num campo só deixaria o painel confuso e a guarda de slot mais difícil de explicar.

## Verificação
- `npx jest --config jest.config.ts src/appointments src/comandas` → 14 suítes, 140 testes
  (inclui `appointment-date.spec.ts`, com o caso de horário de verão em Nova York).
- `npx jest --config jest-integration.config.ts --runInBand
  test/integration/quick-261217-dat-mudar-data.e2e.spec.ts` → 7 cenários: visita inteira
  muda de dia com a mesma comanda; `wholeVisit: false` separa numa comanda do dia novo;
  entra na comanda que a cliente já tem no destino; recusa com pagamento; recusa com
  comanda fechada; data inválida e horário ocupado; mesmo dia é inócuo e o log guarda
  de/para.
- `npx vitest run` nos testes do painel: o novo `appointment-date-dialog.test.tsx`
  (7 testes) e os vizinhos (`appointment-details-*`, `appointment-duration-dialog`,
  `move-appointment`, `day-grid`) → 37 testes.
- `npx tsc --noEmit` nas duas pontas.

## O que não entrou
- Mudar a hora junto com a data (segue pelo arrasto na grade do dia).
- Atendimento preso ao cronograma da noiva continua barrado, como no arrasto.
- Mover vários clientes de uma vez, e o app Android.
