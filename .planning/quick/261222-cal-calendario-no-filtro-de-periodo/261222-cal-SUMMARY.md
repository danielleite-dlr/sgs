# 261222-cal — Calendário no filtro de período (SUMMARY)

## O que mudou

Os campos **De** e **Até** do período personalizado passaram a usar o `DateField` do
design system: o campo mascarado continua, e ao lado vem o botão que abre o calendário
do mês, com navegação entre meses e o dia de hoje marcado.

Como o `PeriodFilter` é compartilhado, o calendário aparece de uma vez em quatro telas:
**Comissões calculadas**, **Financeiro**, **Lista de comandas** e **Previsão**.

## Decisões

- Reuso em vez de componente novo: `ui/date-field.tsx` já fazia exatamente isso e já
  estava em Visitas e no detalhe do agendamento. O filtro só não o usava.
- `label` envolvendo o input virou `Label` com `htmlFor`: o `DateField` tem dois
  controles (campo e botão do calendário), e o rótulo precisa apontar para o campo.
- `data-testid` dos campos mantidos (`period-custom-from` / `-to`), para não quebrar o
  que já dependia deles; os pickers ganharam testid próprio.

## Verificação

- `npx vitest run src/features/operations`: 518 testes, 70 arquivos, verdes — inclui o
  novo caso que escolhe De e Até só pelo calendário e confere o período aplicado.
- `npx tsc --noEmit -p tsconfig.json` no frontend.

## O que não entrou

- Digitar segue funcionando igual; o calendário é um atalho, não substitui o campo.
- O `DateField` local de `FinancialSubPages` é outro componente (placeholder de layout).
