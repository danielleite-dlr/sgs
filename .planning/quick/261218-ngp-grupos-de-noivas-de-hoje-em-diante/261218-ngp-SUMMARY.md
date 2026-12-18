# 261218-ngp — Grupos de noivas: só de hoje em diante

## O que mudou
Só o frontend, em `BridalGroupsPage`:
- "Evento de" nasce com a data de hoje. A lista abre com o que ainda vai acontecer,
  na ordem da data do evento, sem os casamentos antigos na frente.
- Recuar a data em "Evento de" — que é "buscar a data passada" — traz os antigos, como
  já fazia. Para quem não reparar no campo, um botão alterna entre **Ver anteriores**
  (limpa o piso) e **Só de hoje em diante** (recoloca), e uma linha abaixo dos filtros
  diz qual dos dois está valendo; com data futura ela mostra a partir de quando.
- Status **Concluídos** e **Cancelados** limpam o piso sozinhos.
- O vazio da lista agora diz "de hoje em diante" quando o piso está valendo, inclusive
  junto da busca por nome: `Nenhum grupo corresponde a "Zuleica" de hoje em diante.`

## Decisões
- **Backend intocado**: `bridalGroups(status, from, to)` já filtra por `event_date` com
  `gte`/`lte` e ordena por data do evento. O piso é só o valor inicial do filtro que já
  existia — nada de regra nova escondida no servidor, e quem abrir a tela vê no campo
  por que a lista está daquele tamanho.
- **Concluídos/Cancelados sem piso**: evento concluído é, por definição, passado;
  manter o piso entregaria uma lista vazia a quem escolheu justamente ver o histórico.
  O caminho de volta (Ativos) não recoloca o piso sozinho, para não apagar uma data que
  a pessoa tenha digitado.
- **Busca por nome respeita o piso**, como o pedido diz. Por isso a mensagem de vazio
  passou a citar "de hoje em diante": procurar uma noiva de 2025 e receber "nenhum
  grupo" sem explicação seria o próximo chamado.
- **Hoje sai do relógio do navegador** (`toIsoLocal`), igual ao resto da agenda, não do
  fuso gravado na empresa.

## Verificação
- `npx vitest run src/features/bridal/__tests__/bridal-groups-page.test.tsx` → 11 testes,
  4 novos: abre pedindo `from = hoje`; "Ver anteriores" manda `from: null` e volta;
  data passada em "Evento de" traz os antigos; Concluídos limpa o piso.
- `npx vitest run src/features/bridal` → 23 arquivos, 190 testes.
- `npx tsc --noEmit -p tsconfig.json` no frontend.

## O que não entrou
- Tela de Contratos: continua mostrando tudo (o pedido foi só a de grupos).
- Nenhum ajuste de backend, nem no app Android.
