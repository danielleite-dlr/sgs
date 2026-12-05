---
phase: 13-modulos-por-grupo-de-empresa
plan: 13
subsystem: qa
tags: [e2e, playwright, gate, validation]
requires: [13-05, 13-06, 13-07, 13-08, 13-09, 13-10, 13-11, 13-12]
provides:
  - E2E modulos-por-grupo (admin desliga/religa Comercial pela UI; salão perde/recupera menu, rota e API; agenda conclui sem comanda; aba Grupos)
  - apps/e2e/support/phase13.ts (platformToken, setOrgModuleViaApi, clearOrgModulesViaApi, gqlRaw)
  - 13-VALIDATION.md preenchido (nyquist_compliant true)
  - STATE.md com decisões da fase e lista consolidada das provisórias
affects: [13-14]
key-files:
  created:
    - apps/e2e/tests/modulos-por-grupo.spec.ts
    - apps/e2e/support/phase13.ts
  modified:
    - apps/backend/test/integration/phase13-rls-modules.e2e.spec.ts
    - .planning/phases/13-modulos-por-grupo-de-empresa/13-VALIDATION.md
    - .planning/STATE.md
key-decisions:
  - "Decisões provisórias consolidadas no STATE.md (6 itens) para a usuária conferir no checkpoint do 13-14"
requirements-completed: [MOD-10, MOD-11, MOD-14]
completed: 2026-12-05
---

# Phase 13 Plan 13: Fechamento local da fase 13 Summary

O E2E prova o fluxo ponta a ponta. A verificação local está verde em todas as camadas, exceto em falhas antigas de fora da fase. A validação e as decisões ficaram registradas para o 13-14.

## Tarefas

1. E2E de módulos por grupo — commit `744753a`
2. Correção da suíte de RLS (achada na integração inteira) — commit `c4b2ff0`
3. Verificação completa, mapa de validação e STATE — commit `docs(13-13): resumo do plano`

## Verificação

- E2E `modulos-por-grupo.spec.ts`: 4 verdes (setup + 3)
- Regressão E2E (`comercial-visibilidade`, `comercial-funil`, `fluxo-agendamento-comanda-pagamento`, `desconto-agendamento`, `permissoes-perfis`): 11 verdes, 1 falha antiga (abaixo)
- Integração inteira: 122 suítes, 1158 testes verdes (depois da correção de `phase13-rls-modules`)
- lint e `pnpm -r typecheck` limpos; jest unitário: 83 suítes, 997 testes verdes
- vitest: 1434 verdes; 3 falhas antigas de estilo do Comercial

## Falhas antigas (fora do escopo, não corrigidas)

- E2E `comercial-funil.spec.ts`: depois de salvar o lead a tela abre "Novo negócio" em vez de ir para a ficha. Veio da tarefa rápida `ddf40fc` (01/12, menu Comercial no modelo do Atimos), anterior à fase 13; nem o spec nem a `LeadsPage` foram tocados na fase. O spec precisa ser atualizado para o fluxo novo.
- vitest `src/styles/__tests__` (`sem-cor-antiga`, `contraste-valores`): 3 falhas em telas do Comercial vindas das tarefas rápidas.

## Deviations from Plan

1. **[Regra 1 - Bug] `phase13-rls-modules` não compilava**: com o cliente da transação tipado no 13-08, `$queryRawUnsafe` devolvia `unknown`. O tsc do pacote não compila `test/`, só a integração pegou. Corrigido com o tipo da linha.
2. **[Regra 3 - Bloqueio] Chromium do Playwright ausente** (versão 1.63, cache vazio): instalado com `playwright install chromium`, como manda o README do E2E. Sem mudança no repositório.
3. O gate usou o script local de verificação (lint, typecheck, jest, vitest) sem `pnpm install --frozen-lockfile`; as dependências não mudaram na fase.
4. A confirmação do E2E confere o texto fixo do diálogo ("ficam guardados e voltam ao religar"), porque a empresa do seed não tem dados de Comercial para a frase do que fica oculto.

## Self-Check: PASSED
