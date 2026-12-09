---
quick_id: 261209-agd
type: quick
files_modified:
  - apps/frontend/src/features/operations/lib/schedule-grid.ts
  - apps/frontend/src/features/operations/pages/SchedulePage.tsx
  - apps/frontend/src/features/operations/__tests__/schedule-grid.test.ts
  - apps/frontend/src/features/operations/__tests__/agenda-rolagem-inicial.test.tsx
  - apps/e2e/tests/agenda-rolagem-inicial.spec.ts
---

# Quick 261209-agd: Agenda abre no primeiro atendimento do dia

Pedido (09/12): a agenda sempre abre parada nas 07:00, mesmo quando o dia só começa de tarde.
O ideal é abrir no horário do primeiro atendimento — ou duas horas antes dele.

## Tarefa 1 — `initialScrollTop` na lib da grade
- `schedule-grid.ts`: `SCROLL_LEAD_HOURS = 2` e `initialScrollTop(starts, slotHeight)`.
- Pega o primeiro `startsAt` do dia, desce duas horas, alinha na meia hora e devolve a posição
  em px a partir das 07:00; nunca negativo.
- Dia sem atendimento devolve `null`: a grade fica onde está (07:00 no topo).
- Datas inválidas são ignoradas.
- verify: testes unitários em `schedule-grid.test.ts`.

## Tarefa 2 — a agenda aplica a rolagem ao abrir o dia
- `SchedulePage.tsx`: `ref` no contêiner `schedule-scroll` e efeito que grava `scrollTop` quando
  a consulta do dia termina.
- Vale uma vez por dia aberto (chave `visão:data`): trocar de dia recalcula; filtro, busca e
  rolagem da usuária não são desfeitos.
- Só na visão Dia (a visão Semana não tem faixa de horas).
- verify: `agenda-rolagem-inicial.test.tsx` (abre nas 12:00 para um dia que começa às 14:00; topo
  para quem começa às 09:00; dia vazio não mexe; filtro não desfaz; trocar de dia recalcula) e
  E2E `agenda-rolagem-inicial.spec.ts` (dia das 17:00 abre nas 15:00 com o card visível).
