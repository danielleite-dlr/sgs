---
phase: 13-modulos-por-grupo-de-empresa
plan: 05
subsystem: appointments
tags: [agenda, modules, comanda, bridal, push]
requires: [13-03]
provides:
  - createVisitTx(…, modules) sem comanda/sinal/desconto/pacote quando Comanda e caixa está desligado
  - recusa de pacote com Pacotes desligado e de visita de noiva com Eventos desligado (MODULE_DISABLED)
  - "Concluir atendimento" pela agenda (status completed) quando Comanda e caixa está desligado
  - maskAppointmentForModules e AGENDA_MODULE_MESSAGES (puros)
  - Appointment mascarado em list/create/createVisit/move/updateStatus/cancel
  - push de agenda sem dados de noiva com Eventos desligado
affects: [13-09, 13-10, 13-13]
key-files:
  created:
    - apps/backend/src/appointments/appointment-modules.ts
    - apps/backend/src/appointments/appointment-modules.spec.ts
    - apps/backend/test/integration/phase13-core-leaks-agenda.e2e.spec.ts
  modified:
    - apps/backend/src/appointments/appointment-status.ts
    - apps/backend/src/appointments/appointment-status.spec.ts
    - apps/backend/src/appointments/visits.ts
    - apps/backend/src/appointments/appointments.service.ts
    - apps/backend/src/bridal/bridal-schedule.ts
    - apps/backend/src/push/push.service.ts
    - apps/backend/src/push/push.processor.spec.ts
    - apps/backend/src/push/push.service.webpush.spec.ts
key-decisions:
  - "Decisão provisória 1 — Pacotes desligado: packageId recusado com 'Pacotes está desligado para a empresa.', sem dependência nova no D-07. CONFERIR COM A USUÁRIA NO CHECKPOINT DE VERIFICAÇÃO (13-14)"
  - "Decisão provisória 2 — concluir sem Comanda = só status completed, sem dinheiro; completedCount conta e totalSpent fica 0. CONFERIR COM A USUÁRIA NO CHECKPOINT DE VERIFICAÇÃO (13-14)"
  - "Desconto com Comanda desligada sai DISCOUNT_FORBIDDEN (field discount): o item 'Conceder desconto' é do módulo Comanda e já vem desligado, então o serviço recusa antes do createVisitTx; o MODULE_DISABLED de desconto no createVisitTx fica como rede de segurança"
  - "Com Comanda desligada, bridal.coverage fica sem efeito (o preço de contrato só existe dentro da comanda); o contractId do agendamento continua gravado"
  - "Com Comanda ligada, updateAppointmentStatus completed responde 'Para concluir o atendimento, feche a comanda.'"
requirements-completed: [MOD-06, MOD-14]
completed: 2026-12-05
---

# Phase 13 Plan 05: Agenda sem os módulos desligados Summary

Salão ou clínica com Comanda e caixa desligado agenda e conclui atendimentos pela agenda; nada de comanda, sinal, desconto, pacote ou noiva sai pela API quando o módulo está desligado, e os dados antigos voltam ao religar.

## Tarefas

1. Regras puras (máscara do Appointment e conclusão sem comanda) — commit `5698832`
2. Cortes no createVisit, updateStatus, serialização, cronograma da noiva e push — commit `f7d86f6`

## Verificação

- `tsc --noEmit` e lint limpos
- jest `src/appointments src/bridal src/push`: 28 suítes, 275 testes verdes; jest unitário completo: 83 suítes, 997 testes verdes
- integração `phase13-core-leaks-agenda`: 9 testes verdes
- regressão `phase3-`, `phase12`, `quick-261124`: 23 suítes, 187 testes verdes; `phase4` (cronograma da noiva, contratos): 29 suítes, 380 testes verdes
- vitest: só as 3 falhas de estilo antigas do Comercial (ver 13-08-SUMMARY)

## Deviations from Plan

- **Visita de noiva com Eventos desligado é testada pelo serviço, não pelo GraphQL**: `CreateVisitInput` do SDL não tem `bridal` (a visita de noiva vem do cronograma, que já é do módulo Eventos). A suíte chama `AppointmentsService.createVisit` direto.
- A máscara é aplicada por um helper `present(row, modules)` no serviço; `grep -c maskAppointmentForModules` dá 2 (import + helper) em vez de ≥ 4, mas todo retorno de Appointment passa por ele (list, createVisit, move, updateStatus, cancel; create usa createVisit).
- Specs de push (`push.processor.spec.ts`, `push.service.webpush.spec.ts`) passaram a mockar `loadEnabledModulesTx` (o `tx` falso não tem `$queryRaw`); novo caso unitário prova o push de noiva sem dados do grupo com Eventos desligado.
- `prettier --write` sem opções converteu `push/` e `bridal/` para aspas duplas; reaplicado com `--single-quote --print-width 100` (menor diff, estilo da pasta).

## Problemas fora do escopo

- Os arquivos de `authz/` reformatados no 13-04 (`access-admin.service.ts`, `access.resolver.ts`, `access-inventory.helpers.ts`, `module-inventory.spec.ts`) e `phase13-module-guard.e2e.spec.ts` ficaram com aspas duplas, contra a convenção de aspas simples em `authz/` (mesma causa: prettier sem `--single-quote`).

## Self-Check: PASSED
