---
quick_id: 261209-agd
completed: 2026-12-09
---

# Quick 261209-agd: Agenda abre no primeiro atendimento do dia — resumo

- `schedule-grid.ts`: `SCROLL_LEAD_HOURS = 2` e `initialScrollTop(starts, slotHeight)` — pega o
  primeiro `startsAt` do dia, desce duas horas, alinha na meia hora e devolve a posição em px a
  partir das 07:00. Dia sem atendimento devolve `null` (grade fica no topo, como era).
- `SchedulePage.tsx`: `ref` no contêiner `schedule-scroll` e efeito que grava `scrollTop` quando a
  consulta do dia termina. A chave `visão:data` faz valer uma vez por dia aberto: trocar de dia
  recalcula, e filtro, busca ou rolagem da usuária não são desfeitos. Só na visão Dia.
- A faixa continua 07:00–22:00; mudou só onde a grade abre.

## Gate

| Etapa | Resultado |
|-------|-----------|
| typecheck / lint frontend | ok |
| typecheck e2e | ok |
| vitest frontend | 200 arquivos, 1483 testes ok |
| E2E agenda (`tests/agenda-`, `ux-agenda-celular`) | 10/10 |
| E2E novo (`agenda-rolagem-inicial`) | 1/1 — dia das 17:00 abre nas 15:00 com o card visível |
| backend | sem mudança (só frontend) |

## Deviations

- O pedido deixava duas opções (abrir no horário do primeiro atendimento ou duas horas antes).
  Ficou nas duas horas antes: o primeiro atendimento não cola na borda de cima e dá para ver que
  não há nada antes dele.
- A primeira rodada do vitest completo deu 13 falhas em 3 arquivos (incluindo `payment-panel`, que
  este quick não toca): outra sessão comitou no meio da rodada. Repetida com a árvore estável:
  verde.
