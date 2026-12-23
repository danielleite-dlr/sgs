# 261223-lot — Marcar vários contratos como assinados pela lista

**Pedido:** "faz a seleção múltipla na lista" — resposta à pergunta de o que fazer com os
44 contratos que estão em Rascunho mas já foram assinados no papel.

## Situação antes

O 261223-mas deu o caminho para marcar contrato assinado fora do sistema, mas um por um,
pela tela do contrato. Com 44 contratos presos em rascunho — e portanto fora da Previsão
de caixa, que só conta contrato ativo — são 44 idas à tela do contrato, 44 diálogos, 44
vezes a mesma data. Na prática ninguém faz, e a Previsão segue zerada.

## Tarefas

1. `ContractsService.markSignedMany(ids, signedAt, note)`: valida data/observação **uma
   vez** para o lote e depois grava contrato por contrato, cada um na sua transação. Um
   recusado volta em `failures` com o motivo e não derruba os outros. Teto de 200.
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-contracts-core.e2e.spec.ts`
2. `markContractsSigned(ids, signedAt, note): MarkContractsSignedPayload!` com as mesmas
   permissões do singular (`contract.write` + acesso `criar-contrato`).
   verify: mesmo comando
3. Lista de Contratos: coluna de caixinhas (só para quem pode escrever, e só na linha de
   contrato sem assinatura), caixinha "selecionar todos" com estado parcial, barra com a
   contagem e os botões Marcar/Limpar.
   verify: `npx vitest run src/features/bridal/__tests__/contracts-page.test.tsx`
4. `MarkSignedBulkDialog`: uma data e uma observação para o lote; com recusa parcial o
   diálogo fica aberto listando quem ficou de fora, pelo código.
   verify: mesmo comando
5. Tipos e lint nos dois apps; Playwright antes do push.

## Decisões

- **Só rascunho e aguardando aceite entram na seleção.** Contrato `active` já tem aceite
  (link, ZapSign ou marcação); marcar em lote sobrescreveria prova de verdade com uma
  afirmação do studio. Quem precisar disso usa a tela do contrato.
- **Uma transação por contrato, não uma para o lote.** Com 44 contratos, um cancelado no
  meio desfaria os 43 bons. Melhor marcar o que dá e dizer quais não deram.
- **A data é uma só para o lote**, com aviso na tela: assinou em dia diferente, marca pela
  tela do contrato.
- **A seleção zera ao mudar filtro ou busca**, e no envio é cruzada com o que está
  visível: não dá para marcar em lote um contrato que não se está mais vendo.

## Fora de escopo

- Correção direta no banco de staging.
- Desfazer a marcação em lote.
- Seleção de contrato já ativo.
