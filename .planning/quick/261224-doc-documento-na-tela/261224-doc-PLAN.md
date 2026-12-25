# 261224-doc — o documento na tela é sempre o contrato timbrado

## Problema

O quick 261224-ass trocou o texto cru pela via assinada, mas só no contrato assinado pela
ZapSign. Contrato assinado fora do sistema e contrato aguardando assinatura continuavam
mostrando "Texto do contrato (versão 1)" — texto corrido, sem papel timbrado, nada
parecido com o documento que a cliente recebe.

## Tarefas

1. `ContractDetailPage` consulta `contractPdf` (o PDF do próprio sistema, com papel
   timbrado) quando não houver via da ZapSign, e mostra no mesmo card.
   verify: `npx vitest run src/features/bridal/__tests__/contract-detail.test.tsx`

2. Selo no cabeçalho do card: "Assinado fora do sistema em …" no papel marcado na mão,
   "Aguardando assinatura" em quem está em `awaiting_acceptance`, "Via assinada pelas duas
   partes" quando vem da ZapSign.
   verify: mesmo spec

3. O texto da versão, com o SHA-256, continua acessível recolhido, e segue sendo o que a
   tela mostra se o PDF não vier.
   verify: mesmo spec
