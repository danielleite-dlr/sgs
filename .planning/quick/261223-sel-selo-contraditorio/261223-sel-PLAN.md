# 261223-sel — O selo "Aguardando aceite" aparecia onde não devia

**Pedido:** "referente o selo" — com print da lista de Contratos mostrando 44 linhas com
os dois selos juntos, "Rascunho" e "Aguardando aceite".

## Situação antes

`derivedBadges` empurrava o selo "Aguardando aceite" sempre que `needsAcceptance` fosse
verdadeiro. Mas `needsAcceptance` no backend é só `acceptedVersion !== currentVersion`, o
que é verdade em **todo contrato que nunca foi aceito**. Resultado:

- **Rascunho** ganhava "Aguardando aceite" sem o link ter sido gerado para ninguém — o
  contrato não estava aguardando nada, estava sendo escrito.
- **Aguardando aceite** mostrava o mesmo texto duas vezes: uma como status, uma como selo.

O selo só tem sentido num terceiro caso, que é o que ele nasceu para marcar: o contrato
foi aceito e **depois** mudou, então o aceite guardado é de um texto velho.

## Tarefas

1. `derivedBadges`: condicionar o selo a `needsAcceptance && acceptedVersion != null`, e
   renomeá-lo para "Reaceite pendente", que é o que ele quer dizer.
   verify: `npx vitest run src/features/bridal/__tests__/contract-badges.test.ts`
2. Teste novo cobrindo os quatro estados e garantindo que os outros selos não mudaram.
   verify: mesmo comando
3. Lista e detalhe do contrato continuam de pé.
   verify: `npx vitest run src/features/bridal`

## Fora de escopo

- Os 44 contratos em rascunho que na verdade já foram assinados (vem no 261223-lot).
