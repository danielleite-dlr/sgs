# 261218-ngp — Grupos de noivas: só de hoje em diante

**Pedido:** "Deve ser apresentado no grupo de noivas somente grupos de hoje em diante.
Os grupos de datas passadas só devem ser apresentados se buscada a data de datas
passadas."

## Situação antes
A tela já tem os filtros Status, "Evento de"/"até" (data do evento, inclusiva, resolvida
no backend) e a busca por nome/telefone (quick 261201-bg1). Só que "Evento de" nasce
vazio: a lista abre com tudo que existe, casamento de 2025 junto com o do próximo
sábado, ordenado por data do evento e cortado no teto da consulta — então os eventos
que importam ficam depois dos velhos.

Backend não precisa mudar: `bridalGroups(status, from, to)` já filtra por `event_date`
com `gte`/`lte` e ordena por data do evento.

## Tarefas
1. `BridalGroupsPage`: "Evento de" passa a nascer com a data de hoje (fuso do
   navegador). Mudar o campo para uma data passada — que é "buscar a data passada" —
   traz os antigos, como já fazia.
2. Atalho explícito: botão que alterna entre "Ver anteriores" (limpa o piso) e "Só de
   hoje em diante" (recoloca hoje), com uma linha dizendo qual dos dois está valendo.
   Sem isso, quem não reparar no campo de data acha que os grupos sumiram.
3. Status "Concluídos" e "Cancelados" limpam o piso sozinhos: evento concluído é, por
   definição, passado — manter o piso mostraria uma lista vazia.
4. Vazio da lista passa a dizer "de hoje em diante" quando o piso está valendo, inclusive
   junto da busca por nome.
   verify: `npx vitest run src/features/bridal/__tests__/bridal-groups-page.test.tsx`
5. Tipos do frontend.
   verify: `npx tsc --noEmit -p tsconfig.json` em `apps/frontend`

## Fora de escopo
- Backend: nenhum ajuste; o filtro e a ordem já existem.
- Tela de Contratos segue mostrando tudo (o pedido é só a de grupos).
- "Hoje" sai do relógio do navegador, como o resto da agenda; não do fuso da empresa.
