# 261223-sel — O selo "Aguardando aceite" aparecia onde não devia (resumo)

**Origem:** print da lista de Contratos com 44 linhas trazendo "Rascunho" e "Aguardando
aceite" lado a lado — dois selos que se contradizem.

## A causa

`derivedBadges` mostrava o selo sempre que `needsAcceptance` fosse verdadeiro. Só que
`needsAcceptance`, no backend, é apenas `acceptedVersion !== currentVersion` — verdade em
**todo contrato que nunca foi aceito**. O selo não dizia "está aguardando aceite", dizia
"não foi aceito", que é outra coisa.

## O que mudou

`contract-labels.ts`: o selo passa a sair só quando **já houve um aceite e o contrato
mudou depois** (`needsAcceptance && acceptedVersion != null`), e mudou de nome para
**"Reaceite pendente"**, que é o caso que ele marca de verdade: o aceite guardado é de um
texto que não é mais o atual.

| Antes | Depois |
|---|---|
| `Rascunho` + `Aguardando aceite` | só `Rascunho` |
| `Aguardando aceite` + `Aguardando aceite` | só `Aguardando aceite` |
| `Ativo` + `Aguardando aceite` | `Ativo` + `Reaceite pendente` |

`DerivedSource` ganhou `acceptedVersion` no `Pick`, porque a função passou a ler esse
campo.

## Verificação

- `contract-badges.test.ts` (novo): **5 testes** — rascunho nunca aceito sem selo;
  `awaiting_acceptance` sem selo repetido; aceito e editado → "Reaceite pendente"; aceito
  na versão atual sem selo; e os outros selos intactos (Entrada pendente, Quitado,
  Vencido, Vence em 1 dia, cancelado sem selo nenhum).
- Frontend inteiro: **213 arquivos, 1607 testes**, 0 falhas. `tsc` e `eslint` verdes.

## O que não entrou

- Os 44 contratos que estão em rascunho mas já foram assinados no papel: o selo some, mas
  o status continua errado. Isso é o 261223-lot.
