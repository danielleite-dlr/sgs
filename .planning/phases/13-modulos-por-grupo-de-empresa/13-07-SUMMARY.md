---
phase: 13-modulos-por-grupo-de-empresa
plan: 07
subsystem: commercial, contracts
tags: [modules, public-endpoints, jobs, notifications, commercial-win]
requires: [13-03]
provides:
  - contrato por link (ver, aceitar, PDF) com Contratos desligado = 404 de link inválido
  - formulário público de lead com Comercial desligado = 404 neutro, sem gravar
  - extensão do WhatsApp com Comercial desligado = 401 de token inválido, sem revogar
  - tick de lembretes do Comercial pula a empresa com Comercial desligado (lembretes guardados)
  - runForOrg dos alertas de contrato não roda com Contratos desligado (nem reivindica o dia)
  - ganho de negócio sem Contratos só cadastra/vincula a cliente (D-22)
affects: [13-11, 13-13]
key-files:
  created:
    - apps/backend/test/integration/phase13-public-endpoints.e2e.spec.ts
    - apps/backend/test/integration/phase13-side-effects.e2e.spec.ts
  modified:
    - apps/backend/src/contracts/acceptance/contract-acceptance.service.ts
    - apps/backend/src/commercial/public-lead.service.ts
    - apps/backend/src/commercial/whatsapp-ext/extension-token.service.ts
    - apps/backend/src/commercial/commercial-reminders.service.ts
    - apps/backend/src/contracts/alerts/contract-alerts.service.ts
    - apps/backend/src/commercial/commercial-win.service.ts
key-decisions:
  - "Caminhos públicos com módulo desligado respondem exatamente como link/token inválido (sem oráculo); religar devolve tudo"
  - "Jobs não reivindicam nada de módulo desligado: lembretes ficam com notified_at null e o dia de alertas não é marcado, então tudo volta a valer ao religar"
  - "Ganho sem Contratos (ou sem Eventos, que derruba Contratos): sem pacote, data, beneficiária, contrato, grupo ou sinal; nota 'Negócio ganho: cliente cadastrada.'"
  - "Decisão provisória 1 — com Pacotes desligado e Contratos ligado o ganho segue o fluxo atual; com Contratos desligado o pacote é ignorado. CONFERIR COM A USUÁRIA NO CHECKPOINT DE VERIFICAÇÃO (13-14)"
requirements-completed: [MOD-06, MOD-07, MOD-08, MOD-14]
completed: 2026-12-05
---

# Phase 13 Plan 07: Caminhos fora do guard Summary

Links públicos, extensão do WhatsApp, jobs de lembrete e de alertas, sino e ganho de negócio respeitam os módulos desligados, sem apagar nem reivindicar nada, e voltam ao normal ao religar.

## Tarefas

1. Endpoints públicos com módulo desligado — commit `bdc138c`
2. Jobs, sino e ganho de negócio sem Contratos — commit `0327a03`

## Verificação

- integração `phase13-public-endpoints` (4) e `phase13-side-effects` (6) verdes
- regressão: `phase4-public*`, `phase9-public-form`, `phase13-whatsapp-extension` (36 testes) e `phase4-contract-alerts`, `phase4-alerts-boot`, `phase4-notifications-panel`, `phase10-notifications`, `catalog-notifications`, `phase9-*` (17 suítes, 129 testes) verdes
- gate: lint e `pnpm -r typecheck` limpos; jest unitário 83 suítes, 997 testes verdes; vitest só com as 3 falhas de estilo antigas do Comercial (ver 13-08-SUMMARY)

## Deviations from Plan

- `commercial-win.service.ts`: o fechamento do negócio (etapa Ganho, vínculos, nota, follow-ups) virou o helper `markWonTx`, usado pelos dois ramos; sem mudança no fluxo com contrato.
- `notification-visibility.ts` sem mudança (os itens desligados por módulo já escondem os kinds); a prova está em `phase13-side-effects`.
- Os arquivos de aceite, lembretes e alertas já estavam fora do formato do prettier antes; as linhas novas foram formatadas à mão.

## Self-Check: PASSED
