# 261223-lay — Layout da lista de contratos

**Pedido:** "atue na refatoração do layout da tela de contratos. o layout é uma
referência, manter o DS já existente na aplicação" — com mockup da tela.

## O que o mockup traz

Quatro cartões de resumo no topo (total, ativos, aguardando aceite, saldo a receber),
tabela por nome da noiva em vez de código, prazo e saldo na mesma célula, e paginação de
10 em 10 com "Mostrando 1–10 de 67".

## O que não vem do mockup

- **O selo contraditório.** O mockup mostra `Rascunho` + `Aguardando aceite` juntos em
  quatro linhas; é o bug corrigido hoje no 261223-sel. O mockup foi desenhado sobre a tela
  antiga.
- **O código do contrato sumindo.** Confirmado com o Daniel: ele desce para a segunda
  linha, menor, embaixo do nome. É como o contrato é chamado no resto do sistema.

## Tarefas

1. `contractsSummary`: query com total, ativos, aguardando assinatura e saldo a receber,
   em SQL agregado. Não segue o filtro da tela.
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-contracts-core.e2e.spec.ts`
2. Cartões do topo com o mesmo desenho do painel Comercial (`CARD` + rótulo overline +
   valor tabular + ícone em círculo).
   verify: `npx vitest run src/features/bridal/__tests__/contracts-page.test.tsx`
3. Tabela passa a usar o `Table` do DS no lugar do `<table>` cru; colunas viram Noiva
   (nome + código), Data do evento, Total, Pago, Prazo/saldo, Situação.
   verify: mesmo comando
4. Paginação de 10 em 10, com intervalo escrito e navegação só quando há mais de uma
   página; zera ao trocar filtro ou busca.
   verify: mesmo comando
5. A seleção em lote convive com a paginação: cabeçalho marca a página, a barra oferece
   esticar para a lista inteira.
   verify: mesmo comando

## Decisões

- **Os cartões não seguem o filtro.** "Total de contratos" sob o filtro Vencidos viraria
  "total de vencidos", que é outra coisa. Consulta própria, retrato do todo.
- **Saldo a receber conta só contrato ativo**, a mesma régua da Previsão de caixa:
  contrato que ninguém assinou não é dinheiro contratado.
- **Resumo em SQL agregado**, não sobre `list`: `list` carrega o texto inteiro de cada
  contrato, caro demais para contar linhas.
- **Selecionar todos marca a página, e a barra oferece a lista toda.** Com 44 rascunhos em
  5 páginas, marcar de 10 em 10 seria o trabalho que a seleção em lote veio tirar.

## Fora de escopo

- Paginação no servidor (a consulta já devolve tudo; 67 contratos cabem).
- Ordenação por coluna.
