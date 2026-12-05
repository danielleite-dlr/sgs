---
phase: 13-modulos-por-grupo-de-empresa
plan: 11
subsystem: frontend
tags: [commercial, router, access-route, modules]
requires: [13-04, 13-07, 13-12]
provides:
  - Marcar como ganho sem Contratos (só cadastro da cliente, abre a ficha)
  - Negócio sem seletor de pacote nem consulta de pacotes quando Pacotes está desligado
  - PROTECTED_ROUTES exportado e teste de que toda rota de módulo exige item do próprio módulo
affects: [13-13]
key-files:
  created:
    - apps/frontend/src/features/commercial/__tests__/win-deal-modules.test.tsx
    - apps/frontend/src/__tests__/router-modules.test.tsx
  modified:
    - apps/frontend/src/features/commercial/components/WinDealDialog.tsx
    - apps/frontend/src/features/commercial/components/DealFormDialog.tsx
    - apps/frontend/src/features/commercial/components/deal-sheet/DealInfoTab.tsx
    - apps/frontend/src/router.tsx
key-decisions:
  - "Sem Contratos, o ganho envia depositPaid false, depositLines null e beneficiaryName null; toast 'Negócio ganho. Cliente cadastrada.' e navega para /clientes/{clientId} (campo clientId já existia no payload)"
  - "Decisão provisória 1 — sem Pacotes, o negócio não mostra seletor de pacote nem desconto sobre ele e não altera o pacote gravado (packageId não é enviado). CONFERIR COM A USUÁRIA NO CHECKPOINT DE VERIFICAÇÃO (13-14)"
  - "Sub-páginas de relatório do Financeiro: caixa e motivos-desconto → fin-comandas; pagamento-profissionais → fin-comissoes; demais → itens do Financeiro"
requirements-completed: [MOD-11, MOD-06]
completed: 2026-12-05
---

# Phase 13 Plan 11: Comercial sem Contratos/Pacotes e rotas de módulo protegidas Summary

O Comercial funciona sem Contratos (ganhar o negócio só cadastra a cliente) e sem Pacotes (sem seletor nem consulta de pacotes); um teste garante que toda rota de tela de módulo fica sob `AccessRoute` com itens do próprio módulo.

## Tarefas

1. Ganho e negócio no Comercial sem Contratos e sem Pacotes — commit `266f30e`
2. Rotas de módulo sempre sob AccessRoute — commit `8e3a307`

## Verificação

- vitest `src/features/commercial`: 19 arquivos, 100 testes verdes (5 novos)
- vitest `src/__tests__` + `src/features/access`: 9 arquivos, 106 testes verdes
- gate: lint e typecheck limpos; jest 83 suítes, 997 testes verdes; vitest 1434 verdes e só as 3 falhas antigas de `src/styles/__tests__`

## Deviations from Plan

1. **[Regra 2 - Faltava proteção] Sub-páginas de relatório do Financeiro sem `access`** (`/financeiro/caixa`, `pagamento-profissionais`, `fluxo`, `despesas`, `clientes-debito`, `contas`, `exportacao`, `antecipacao`, `motivos-desconto`). Hoje estão desligadas pela flag `financeiroRelatorios`; ganharam os itens do módulo dono para não abrirem com o módulo desligado se a flag for ligada.
2. Sem Contratos, a pergunta de debutante também some (o nome da debutante só serve ao contrato).
3. No painel do negócio (`DealInfoTab`), sem Pacotes some também a linha de desconto (o desconto é sobre o preço do pacote).
4. Sem codegen: nenhum documento gql mudou.

## Self-Check: PASSED
