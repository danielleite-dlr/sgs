# 261224-ctd — A tela do contrato no padrão do DS

**Pedido:** "PRECISO QUE ESSA TELA, ASSIM COMO A TELA DE CONTRATOS E GRUPO DE NOIVAS, FOI
REFORMULADO O LAYOUT, QUE ESSA TELA TBM SEJA REFORMULADA PARA MANTER O PADRÃO E O DS" —
com o print do detalhe do CT-2027-047. E, no mesmo fôlego: "NESSA TELA SÓ FAZ SENTIDO TER
NOIVA e CONTRATANTE SE FOR DEBUTANTE, POIS A DEBUTANTE É MENOR E TEM UM RESPONSÁVEL; NO
CASO DA NOIVA ELA JÁ É A CONTRATANTE".

## O que estava acontecendo

1. Todo `Card` do DS para em `max-w-[400px]` (`components/ui/card.tsx`), e esta tela é
   feita de cards: numa grade de duas colunas cada um ficava com ~400 px e o resto da
   página era branco — a mesma causa dos quicks 261224-cfg (Configurações) e da emenda de
   Integrações.
2. O resumo do topo era uma linha corrida de `<span>`, enquanto Grupos de Noivas já usa a
   ficha em `<dl>` com rótulos `text-overline`.
3. "Noiva: DANIEL LEITE · Contratante: DANIEL LEITE" repetia o mesmo nome, porque na noiva
   a contratante é ela mesma.

## Tarefas

1. `max-w-none` nos cards da tela (inclusive `ContractLinkCard`) e grade que use a largura:
   Valores ao lado da Assinatura, o resto em linha cheia.
   verify: `npx vitest run src/features/bridal/__tests__/contract-detail.test.tsx`
2. Ficha do topo em `<dl>`, no mesmo molde de `bg-detail-sheet`: Situação (badges), a
   pessoa do evento, Contratante **só quando for outra pessoa**, Grupo, Data do evento.
   verify: `npx vitest run src/features/bridal`
3. Texto do contrato em card de altura limitada com rolagem e medida de leitura, para o
   documento não esticar a página inteira.
   verify: `npx vitest run src/features/bridal/__tests__/contract-detail.test.tsx`
4. e2e: o seletor `span` com "Contratante: <nome>" vira `contract-detail-contractor`.
   verify: `npx playwright test tests/contrato-pela-noiva.spec.ts`

## Decisões

- **Contratante aparece quando o cliente é diferente** (`contractorClientId !==
  brideClientId`), não quando o evento é debutante: cobre o responsável da debutante, que é
  o caso real, e também a noiva cujo contrato está no nome de outra pessoa, sem esconder
  dado de quem assina.
- **O `Card` do DS continua com os 400 px.** Mesmo motivo do 261224-cfg: mudar o teto mexe
  na aplicação inteira.

## Fora de escopo

- Mudar campos, regras ou textos do contrato; só o arranjo da tela.
