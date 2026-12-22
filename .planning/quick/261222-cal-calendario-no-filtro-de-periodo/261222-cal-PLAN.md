# 261222-cal — Calendário no filtro de período

**Pedido:** na tela Comissões calculadas, "precisa colocar o modalzinho do calendário
para seleção, facilita muito". Os campos DE e ATÉ do período personalizado eram caixas
de texto `dd/mm/aaaa` sem seletor.

## Situação antes

`PeriodFilter` montava os dois campos com `Input` cru + `maskDateBR`. O componente
`ui/date-field.tsx` — input mascarado com botão de calendário e popover de mês, já usado
em Visitas e no detalhe do agendamento — existia e não era aproveitado ali.

Como o `PeriodFilter` é compartilhado, o filtro é o mesmo em Comissões calculadas,
Financeiro, Lista de comandas e Previsão.

## Tarefas

1. `PeriodFilter`: os dois campos passam a ser `DateField`, com `Label`/`htmlFor` no
   lugar do `label` que envolvia o input (o DateField tem dois controles: campo e botão).
   Os `data-testid` seguem `period-custom-from`/`-to`, então o que já existia continua
   valendo; os pickers ganham testid próprio.
   verify: `npx vitest run src/features/operations/__tests__/period-filter.test.tsx`
2. Teste novo: escolher De e Até só pelo calendário e conferir o período aplicado.
   verify: `npx vitest run src/features/operations`

## Fora de escopo

- Digitar continua funcionando; o calendário é um botão ao lado, não substitui o campo.
- O `DateField` local de `FinancialSubPages` é outro componente (placeholder de layout) e
  não muda aqui.
