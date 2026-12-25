# 261224-ord — contrato cancelado no fim da fila

## Problema

Na aba Contratos, o filtro "Todos" lista por data de criação (mais recente primeiro), então
um contrato cancelado hoje aparece acima de todos os que ainda pedem alguma coisa —
entrada pendente, saldo a vencer, assinatura. Com dez por página, os que importam caem
para a segunda página.

## Tarefas

1. `ContractsPage`: em "Todos", cancelado por último, mantendo a ordem do servidor dentro
   de cada grupo (o `sort` do JS é estável). Os outros filtros seguem como estão.
   verify: `npx vitest run src/features/bridal/__tests__/contracts-page.test.tsx`
