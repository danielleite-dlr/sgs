---
phase: 13-modulos-por-grupo-de-empresa
plan: 06
subsystem: clients, comandas
tags: [modules, client-overview, client-history, comanda, credit]
requires: [13-03]
provides:
  - clientOverview/clientHistory sem seções de módulos desligados (consulta nem é feita)
  - comanda recusando entrada nova de Produtos, Pacotes, Contratos e crédito (Financeiro) com MODULE_DISABLED
  - Comanda.clientCreditBalance '0.00' com Financeiro desligado
  - suíte phase13-core-leaks-ficha
affects: [13-10, 13-13]
key-files:
  created:
    - apps/backend/test/integration/phase13-core-leaks-ficha.e2e.spec.ts
  modified:
    - apps/backend/src/clients/client-overview.ts
    - apps/backend/src/comandas/comandas.service.ts
    - apps/backend/src/comandas/comanda-serialize.ts
key-decisions:
  - "Crédito de cliente pertence ao Financeiro: com ele desligado, o pagamento com crédito some e é recusado na comanda, mas fechar/reabrir comanda que já tem crédito continua gravando o movimento (livro íntegro, D-03)"
  - "Decisão provisória 2 (do 13-05) — atendimento concluído sem comanda conta em completedCount; totalSpent fica 0. CONFERIR COM A USUÁRIA NO CHECKPOINT DE VERIFICAÇÃO (13-14)"
  - "Com Eventos desligado, os próximos atendimentos da ficha saem com kind 'normal' (sem 'trial'/'event'), além de bridalGroupId null"
  - "comanda-close.ts não foi tocado: módulo desligado bloqueia só entrada nova"
requirements-completed: [MOD-06, MOD-14]
completed: 2026-12-05
---

# Phase 13 Plan 06: Ficha, histórico e comanda por módulo Summary

A ficha e o histórico da cliente mostram só o que pertence a módulos ligados, sem nem consultar o resto; a comanda recusa entradas novas de módulos desligados e o fechamento segue íntegro.

## Tarefas

1. Ficha e histórico da cliente por módulo — commit `c39d723`
2. Entradas da comanda de outros módulos e saldo de crédito — commit `ba39873`

## Verificação

- `tsc --noEmit` e lint limpos
- integração `phase13-core-leaks-ficha`: 12 testes verdes (`describe('ficha')` 7, `describe('comanda')` 5)
- regressão `phase3-`, `quick-client-overview`, `clients.e2e`, `phase4-comanda-contract`, `phase12-1-comanda`: 22 suítes, 205 testes verdes
- gate: lint e `pnpm -r typecheck` limpos; jest unitário 83 suítes, 997 testes verdes; vitest só com as 3 falhas de estilo antigas do Comercial (ver 13-08-SUMMARY)
- `comanda-close.ts` sem diff

## Deviations from Plan

- As 4 recusas da comanda passam por um helper `assertModuleOn(tx, id, mensagem, campo)` no serviço; `grep -c MODULE_DISABLED comandas.service.ts` dá 1 (no helper) em vez de ≥ 4, mas os 4 pontos (`addItem` de produto, `addPackage`, `linkItemToContract`, `addPayment` com crédito) chamam o helper dentro do tx do `mutate`, antes de qualquer escrita.
- O saldo de crédito é pulado em `loadComandaViews` (lista e detalhe), não só em `loadComandaView`, porque o detalhe delega para a lista.
- `clients.service.ts` só repassa os resultados; não precisou mudar.
- Os arquivos tocados não estavam no formato do prettier antes; as mudanças foram formatadas à mão no estilo do arquivo (exceto `client-overview.ts`, que já estava em `--single-quote --print-width 100` e foi reformatado só nas linhas mexidas).

## Self-Check: PASSED
