# 261217-dat — Mudar a data de um atendimento já agendado

**Pedido:** "quero que seja criado algo para que eu possa alterar a data, pois isso pode
acontecer com frequência" — seis atendimentos marcados para 18/12 eram do dia 19/12.

## Situação antes
A agenda só move atendimento **dentro do mesmo dia**: o arrasto da grade do dia troca
horário e profissional (`moveAppointment`), e o painel de detalhes ajusta a duração
(quick 261209-dur). Não existe campo de data num atendimento criado. Para corrigir o dia
só restava cancelar e recriar — o que mata a comanda aberta e gera outra com código novo.

O domínio já aceita: `moveAppointmentTx` não tem nenhuma trava de "mesmo dia" e passa
pelas guardas de slot livre, status movível e cronograma da noiva. O que falta é (a) a
porta de entrada e (b) o que fazer com a comanda, que é **uma por cliente por dia**
(quick 261124-owd): se um atendimento muda de dia e deixa outros para trás, a comanda
ficaria com itens em dois dias e o fechamento (261124-k9b) herdaria a data errada.

## Tarefas
1. `appointment-date.ts` (novo, puro): `sameLocalTimeOn(instant, dia, tz)` — mesma hora
   local em outro dia, com duas passadas de deslocamento para não errar em fuso com
   horário de verão — e validação do dia `AAAA-MM-DD`. `tzOffsetMs` passa a ser
   exportado de `comanda-close-date.ts` em vez de duplicado.
   verify: `npx jest --config jest.config.ts src/appointments/appointment-date.spec.ts`
2. `comanda-rebind.ts` (novo): quando o atendimento muda de dia e a comanda **continua
   com outros atendimentos**, ele sai dela e entra na comanda da cliente no dia de
   destino (reaproveita a aberta, senão abre uma), levando junto os itens; recalcula o
   total das duas. Comanda fechada recusa ("reabra antes"); comanda com pagamento
   recusa (o total cairia abaixo do que já foi pago). Quando nada fica para trás, a
   comanda viaja junto e nada é remanejado.
   verify: `npx jest --config jest.config.ts src/comandas`
3. `appointments.service.ts`: `changeDate(orgId, memberId, { id, date, wholeVisit })`.
   Decide o conjunto que vai mudar — só o atendimento, ou todos os da mesma comanda
   naquele dia local (padrão) —, calcula o novo início de cada um mantendo hora e
   profissional, remaneja a comanda **antes** de mover (senão a busca pelo dia de
   destino acharia a própria comanda de origem) e chama `moveAppointmentTx` para herdar
   as guardas. Auditoria `appointment.date` com de/para por atendimento.
4. Schema + resolver: `changeAppointmentDate(input: ChangeAppointmentDateInput!)`,
   com `@RequireAccess('agenda')` e `@RequirePermission(APPOINTMENT_WRITE)`, igual ao
   `moveAppointment`.
   verify: `npx jest --config jest.config.ts src/authz src/appointments`
5. Frontend: bloco "Mudar a data" no `AppointmentDetailsDialog`, ao lado do ajuste de
   duração — `DateField` (dd/mm/aaaa com calendário), caixa "levar os outros
   atendimentos da cliente neste dia" e aviso de que a hora não muda. Só aparece com
   `canWrite` e status movível, como a duração.
   verify: `npx vitest run src/features/operations/__tests__`
6. Integração: mudar a data de uma visita inteira (comanda vai junto, mesmo código),
   mudar só um atendimento de uma visita de dois (sai para outra comanda do dia novo),
   recusa com comanda fechada e com pagamento, e slot ocupado no dia de destino.
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/quick-261217-dat-mudar-data.e2e.spec.ts`
7. Tipos nas duas pontas.

## Fora de escopo
- Mudar a hora junto com a data: a hora continua pelo arrasto na grade do dia.
- Atendimento preso ao cronograma da noiva segue barrado (`assertNotTimelineLinkedTx`),
  como no arrasto.
- App Android não muda.
- Mover em lote vários clientes de uma vez.

## Cuidado com o repositório
Outra sessão está com trabalho não commitado no quick 261217-exc (excluir comanda):
`access-catalog.ts`, `comandas.resolver.ts`, `operations-permissions.ts`,
`ComandaPage.tsx` e três testes. Não encostar nesses arquivos nem commitá-los.
