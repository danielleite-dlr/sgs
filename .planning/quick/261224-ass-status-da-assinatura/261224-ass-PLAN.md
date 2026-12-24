# 261224-ass — um status só no card de assinatura

## Problema

No card "Assinatura do contrato" da tela do contrato, a linha de estado só reconhece dois
caminhos de aceite: a linha em `acceptances` (aceite pelo link público do sistema) e a
marcação manual (`acceptanceSource === 'manual'`). A assinatura pela ZapSign não é nenhum
dos dois — o webhook grava `acceptedAt` e `acceptanceSource = 'zapsign'` no contrato, sem
criar `acceptances` —, então o card cai no `else` e escreve **"Aguardando assinatura"**
logo acima de "Assinado pelas duas partes · assinou em ...".

Com as duas partes assinadas o card também continua mostrando os links de assinatura, o
botão "Gerar novo link de assinatura" e o atalho "A cliente já assinou fora do sistema" —
o processo acabou, não há mais o que fazer ali.

## Tarefas

1. `ContractLinkCard`: reconhecer a assinatura eletrônica concluída
   (`signature.status === 'signed'`) como estado do contrato e mostrar um status só, em
   destaque, com a data da última assinatura e a versão assinada.
   verify: `npx vitest run src/features/bridal/__tests__/contract-detail.test.tsx`

2. `ContractLinkCard`: com a assinatura concluída e o contrato inalterado desde então,
   sumir com "Gerar novo link de assinatura", com "A cliente já assinou fora do sistema"
   e com o bloco de pendências. Contrato alterado depois da assinatura
   (`needsAcceptance && acceptedVersion != null`) mantém o aviso e o botão.
   verify: mesmo spec

3. `ContractSignatureLinks`: assinado, não mostrar mais URL nem botão de copiar — só quem
   assinou e quando; a linha de status geral sai, porque passou a ser a do card.
   verify: mesmo spec

4. Testes novos: assinado pela ZapSign não mostra "Aguardando assinatura", não mostra link
   nem os dois botões; assinado e contrato alterado depois mantém o botão de novo link.
   verify: `npx vitest run src/features/bridal` e `npx tsc --noEmit -p tsconfig.json`
