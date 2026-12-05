---
phase: 13-modulos-por-grupo-de-empresa
plan: 09
subsystem: frontend
tags: [agenda, modules, frontend, appointment-details, visit-form]
requires: [13-04, 13-05]
provides:
  - detalhe do agendamento sem sinal/comanda com Comanda e caixa desligado e sem link de noiva com Eventos desligado
  - botão "Concluir atendimento" (data-testid appointment-complete) quando Comanda e caixa está desligado
  - Cadastrar agendamento sem Sinal/Desconto/Pacote conforme os módulos, sem consultar pacotes
affects: [13-13]
key-files:
  created:
    - apps/frontend/src/features/operations/__tests__/appointment-details-modules.test.tsx
    - apps/frontend/src/features/operations/__tests__/visit-form-modules.test.tsx
  modified:
    - apps/frontend/src/features/operations/components/calendar/AppointmentDetailsDialog.tsx
    - apps/frontend/src/features/operations/components/calendar/VisitFormDialog.tsx
key-decisions:
  - "Decisão provisória 2 — 'Concluir atendimento' só muda o status para completed, sem dinheiro. CONFERIR COM A USUÁRIA NO CHECKPOINT DE VERIFICAÇÃO (13-14)"
  - "Concluir aparece para agendamento marcado, confirmado ou em atendimento, só para quem pode escrever na agenda"
  - "Partes de módulo desligado somem sem aviso (D-16); acesso antigo sem enabledModules = tudo ligado"
requirements-completed: [MOD-11, MOD-06]
completed: 2026-12-05
---

# Phase 13 Plan 09: Agenda no frontend sem os módulos desligados Summary

Salão ou clínica sem Comanda e caixa agenda, confirma e conclui pela agenda; o detalhe e o Cadastrar agendamento não mostram comanda, sinal, desconto, pacote ou noiva quando o módulo está desligado.

## Tarefas

1. Detalhe do agendamento por módulo e "Concluir atendimento" — commit `46bb713`
2. Cadastrar agendamento por módulo — commit `d384d4e`

## Verificação

- vitest `src/features/operations`: 64 arquivos, 467 testes verdes (inclui os 2 novos, com 15 testes)
- typecheck e lint do frontend limpos
- gate completo: lint e `pnpm -r typecheck` limpos; jest unitário 83 suítes, 997 testes verdes; vitest 1380 verdes, só as 3 falhas de estilo antigas do Comercial (ver 13-08-SUMMARY)

## Deviations from Plan

- **Sem seção de noiva no Cadastrar agendamento**: o formulário não tem seção/prefill de noiva próprios (o SDL não aceita `bridal` em `CreateVisitInput`, ver 13-05; o prefill vem do grupo da noiva, cuja tela some com Eventos desligado). O `useModuleEnabled('eventos')` no formulário corta a exceção de cronograma de noiva (`canOverrideTimeline`).
- **`SchedulePage.tsx` sem mudança**: o `onCreated` só refaz as consultas; o aviso já sai do formulário ("Agendamento criado." quando não há comanda).
- O bloco de Desconto usa `canDiscount = item ligado && comandaOn`; o envio do desconto já dependia de `canDiscount`.

## Self-Check: PASSED
