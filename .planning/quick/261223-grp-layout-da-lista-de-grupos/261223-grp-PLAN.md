# 261223-grp — Layout da lista de Grupos de Noivas

**Pedido (por voz, 2026-12-23):** "Logo após a subida do que você está fazendo neste
momento, antes da revisão dos testes, coloque no seu roadmap para nós aplicarmos o mesmo
padrão de layout de contratos lá e na tela de grupo de noivas." Confirmado por texto:
"pode seguir com o layout de grupo de noivas".

## O que "o mesmo padrão" quer dizer aqui

O padrão é o que ficou em Contratos **depois da emenda** do 261223-lay:

- tabela no `Table` do design system, não `<table>` cru;
- identificação pelo nome, com o dado secundário em cinza na linha de baixo;
- busca na mesma faixa dos filtros;
- paginação de 10 com o intervalo escrito.

**Sem os cartões de resumo.** Eles entraram e saíram no mesmo dia em Contratos, porque em
base pequena repetiam o que a tabela já diz. Levá-los para uma tela nova seria repetir o
erro que o Daniel acabou de mandar desfazer.

## Tarefas

1. Tabela passa para o `Table` do DS; a coluna "Noiva" separada sai e a noiva desce para a
   segunda linha, em cinza, sob o nome do grupo.
   verify: `npx vitest run src/features/bridal/__tests__/bridal-groups-page.test.tsx`
2. Busca sai do bloco próprio e entra na faixa dos filtros, com rótulo "Buscar" (os
   vizinhos são campos rotulados).
   verify: mesmo comando
3. Paginação de 10 em 10, com "Mostrando X–Y de N grupos" e navegação; volta para a
   primeira página ao mexer em filtro, período ou busca.
   verify: mesmo comando
4. Linha inteira clicável para o grupo, com `stopPropagation` nos links de dentro.
   verify: mesmo comando

## Decisões

- **A noiva vira segunda linha em vez de coluna.** É o mesmo movimento que o código do
  contrato fez em Contratos: o nome do grupo é por onde a pessoa procura, a noiva é
  confirmação. Duas colunas de nome lado a lado competiam pela mesma leitura.
- **A busca ganhou rótulo.** Em Contratos ela é um campo solto com lupa e placeholder; aqui
  ela entra ao lado de Status, De, Até, que são campos rotulados — sem rótulo, ficaria
  desalinhada e sem par.
- **Paginação no cliente.** `bridalGroups` já devolve a lista inteira e a tela filtra em
  memória (status, período, assistente pendente, busca); paginar no servidor exigiria levar
  todos esses filtros para a query, o que é outro trabalho.

## Fora de escopo

- Paginação no servidor e ordenação por coluna (igual ao 261223-lay).
- Seleção em lote: não há ação em lote para grupo.
