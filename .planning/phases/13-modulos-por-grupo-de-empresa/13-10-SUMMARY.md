---
phase: 13-modulos-por-grupo-de-empresa
plan: 10
subsystem: frontend
tags: [modules, clients, dashboard, comanda, frontend]
requires: [13-04, 13-06]
provides:
  - ficha da cliente sem grupos de noiva, contratos, crédito e Abrir comanda de módulos desligados
  - histórico sem tipos e comandas abertas de módulos desligados
  - comanda sem Adicionar produto/pacote e vínculo a contrato de módulos desligados
  - pagamento sem crédito com Financeiro desligado
affects: [13-13]
key-files:
  created:
    - apps/frontend/src/features/clients/__tests__/client-situation-modules.test.tsx
    - apps/frontend/src/features/operations/__tests__/comanda-modules.test.tsx
  modified:
    - apps/frontend/src/features/clients/components/ClientSituation.tsx
    - apps/frontend/src/features/clients/components/ClientHistoryTab.tsx
    - apps/frontend/src/pages/ClienteDetailPage.tsx
    - apps/frontend/src/features/operations/pages/ComandaPage.tsx
    - apps/frontend/src/features/operations/components/comanda/PaymentPanel.tsx
key-decisions:
  - "Parte de módulo desligado some sem aviso, mesmo com dado antigo em cache (D-21)"
  - "Linha de pagamento com crédito já lançada continua listada com Financeiro desligado (D-03)"
  - "Tipo do histórico escolhido que fica indisponível volta para 'Tudo'"
requirements-completed: [MOD-11, MOD-06]
completed: 2026-12-05
---

# Phase 13 Plan 10: Ficha, histórico, Início e comanda por módulo Summary

A ficha, o histórico, o Início e a comanda mostram só partes de módulos ligados; o Início não consulta cards de módulo desligado.

## Tarefas

1. Ficha, histórico e Início por módulo — commit `6ef80f4`
2. Comanda e pagamento por módulo — commit `376ea48`

## Verificação

- vitest `src/features/clients` + `src/pages`: 10 arquivos, 72 testes verdes
- vitest `src/features/operations`: 65 arquivos, 474 testes verdes
- typecheck e lint do frontend limpos
- gate: lint e `pnpm -r typecheck` limpos; jest unitário 83 suítes, 997 testes verdes; vitest 1396 verdes, só as 3 falhas de estilo antigas do Comercial (ver 13-08-SUMMARY)

## Deviations from Plan

- **`DashboardPage.tsx` sem mudança**: todos os cards de módulo (contratos, comandas abertas, KPIs financeiros, previsão) já dependiam do item de acesso com `skip` na consulta, e os itens de módulo desligado não vêm no `myAccess` (13-04). O teste novo prova que nenhuma dessas consultas roda.
- **Histórico sem opção de pagamento de contrato no filtro**: o filtro nunca ofereceu `contract_payment`; com Contratos desligado as linhas desse tipo são também filtradas na tela (além do corte do servidor, 13-06).
- O histórico filtra na tela os itens de tipo de módulo desligado (cache antigo), além do corte no servidor.
- Os testes da comanda dão ao acesso de teste as permissões de comanda (o `accessWithout` vem sem permissões).

## Self-Check: PASSED
