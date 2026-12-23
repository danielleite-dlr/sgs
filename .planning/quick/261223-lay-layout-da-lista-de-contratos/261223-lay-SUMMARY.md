# 261223-lay — Layout da lista de contratos (resumo)

**Origem:** mockup da tela de Contratos, com o pedido de tratá-lo como referência e manter
o design system da aplicação.

## O que mudou

**Quatro cartões no topo** — Total de contratos, Ativos, Aguardando assinatura e Saldo a
receber, com o mesmo desenho dos cartões do painel Comercial: a classe `CARD`, rótulo em
overline, valor tabular e ícone em círculo com tom semântico. Nada de componente novo.

**`contractsSummary`** — query própria, em SQL agregado. Não passa por `list` porque `list`
carrega o texto inteiro de cada contrato, caro demais para contar linhas e somar saldo.

**Tabela no `Table` do DS**, no lugar do `<table>` cru que a tela usava. Colunas: Noiva
(nome, com o código em cinza na linha de baixo), Data do evento, Total, Pago, Prazo/saldo
e Situação.

**Paginação de 10 em 10**, com o intervalo escrito ("Mostrando 1–10 de 67 contratos") e os
botões aparecendo só quando há mais de uma página. Trocar filtro ou busca volta para a
primeira página.

**Seleção em lote convivendo com a paginação** — a caixinha do cabeçalho marca os sem
assinatura **da página**, e a barra oferece "Selecionar os 44 sem assinatura" para esticar
à lista inteira. Sem esse convite, marcar 44 rascunhos viraria cinco rodadas de dez, que é
exatamente o trabalho que o 261223-lot veio tirar.

## Decisões

- **Os cartões não seguem o filtro da lista.** Sob o filtro Vencidos, "Total de contratos"
  viraria "total de vencidos" — outro significado para o mesmo rótulo. São o retrato do
  todo, por consulta própria.
- **Saldo a receber conta só contrato ativo**, a mesma régua da Previsão de caixa:
  contrato que ninguém assinou ainda não é dinheiro contratado. Os 44 que forem marcados
  como assinados entram nessa conta naturalmente.
- **O código do contrato não sumiu**, como o mockup sugeria: desceu para a segunda linha,
  embaixo do nome. Decisão confirmada com o Daniel — é como o contrato é chamado no recibo,
  na recusa do lote e na conversa com a cliente.
- **O selo contraditório do mockup não foi copiado.** Ele mostra `Rascunho` + `Aguardando
  aceite` juntos em quatro linhas; é o bug que o 261223-sel corrigiu hoje. O mockup foi
  desenhado sobre a tela antiga.
- **Prazo e saldo na mesma célula.** A pergunta é sempre "quanto falta e até quando"; em
  colunas separadas obriga a ler duas vezes.

## Verificação

- `contracts-page.test.tsx`: **26 testes**, 6 novos — os cartões trazem os números do
  resumo; os cartões **não mudam** quando o filtro muda; o código aparece na linha da noiva
  e a coluna Código sumiu do cabeçalho; paginação de 10 com o intervalo certo nas duas
  páginas; uma página só não mostra navegação; cabeçalho marca 10 e a barra estica para 12.
- `phase4-contracts-core`: **57 testes**, 3 novos — contagem por situação com o saldo a
  receber só dos ativos (o rascunho de mesmo valor não entra); contrato cancelado fora da
  conta; o que já foi pago desce do saldo.
- Backend **1108** unitários. Frontend **213 arquivos, 1621 testes**. `tsc` e `eslint`
  verdes nos dois apps.

## O que não entrou

- Paginação no servidor: a consulta já devolve tudo e 67 contratos cabem sem incômodo.
- Ordenação por coluna.

---

## Emenda (mesmo dia) — os cartões saíram

**Pedido:** "remova esse dash, no fim não faz sentido manter" e "coloca o campo de busca na
mesma linha dos filtros", com print dos cartões mostrando Total 64, Ativos 64, Aguardando
assinatura 0, Saldo a receber R$ 64.890,00.

**Por que o print dá razão ao pedido:** depois de marcar os 44 rascunhos como assinados,
Total e Ativos passaram a ser o mesmo número e Aguardando zerou. Três dos quatro cartões
deixaram de dizer qualquer coisa, e o quarto repete o que a coluna Saldo já mostra linha a
linha. Em base pequena, o resumo não resume nada.

**O que saiu:** os cartões, o componente `SummaryCard`, a constante `CARD` — e, porque
ficaram sem consumidor, também a query `contractsSummary` inteira: tipo no schema,
resolver, `ContractsService.summary`, a query e o tipo no `contracts.api.ts` e os três
testes de integração. Código sem chamador não fica "por via das dúvidas"; o git guarda.

**O que entrou:** busca e filtros na mesma faixa. No celular a busca ocupa a linha e os
seis filtros quebram embaixo, em vez de espremer tudo.

**Verificação:** `contracts-page` **24 testes** (os 2 dos cartões saíram, os 4 de layout
ficaram), `phase4-contracts-core` **54**, backend 1108 unitários, `tsc` e `eslint` verdes
nos dois apps.
