# 261224-cfg — O vão branco na aba Configurações de Contratos

**Pedido:** "na tela de configurações em contratos, pq tem esse espaço grande em branco"
(print mostrando os quatro primeiros blocos numa coluna estreita e as seções de baixo em
largura inteira).

## Causa

`components/ui/card.tsx` traz `w-full max-w-[400px]` no próprio `Card`. Os quatro blocos
de cima (Dados do studio, Papel timbrado, Prazos, Textos do contrato) usam `Card` e param
em 400 px; Cláusula de cancelamento, Alertas e Janela do dia são `<section>` solta e usam
a largura toda. Daí o degrau no meio da página.

## Tarefas

1. Soltar o teto de 400 px só nos cards desta aba (`max-w-none`), sem tocar no `Card` do
   DS, que é usado pela aplicação inteira.
   verify: `npx vitest run src/features/bridal/__tests__/contract-settings-tab.test.tsx`
2. Dados do studio ao lado de Papel timbrado + Prazos, numa grade de duas colunas a
   partir de `lg`.
   verify: mesmo comando
3. Textos do contrato em largura inteira, com os campos em duas colunas e as cláusulas
   (o campo de 20 linhas) ocupando a linha toda.
   verify: mesmo comando

## Decisões

- **Não mexer no `Card` do DS.** O `max-w-[400px]` vale para a aplicação toda; tirá-lo
  arrumaria esta tela e mexeria em todas as outras de uma vez, sem ninguém pedir.
- **Duas colunas só a partir de `lg`.** Abaixo disso a coluna única já era o certo.
