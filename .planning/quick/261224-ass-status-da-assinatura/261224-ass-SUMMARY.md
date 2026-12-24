# 261224-ass — um status só no card de assinatura, e a via assinada na tela

## O que mudou

**Um status só.** O card "Assinatura do contrato" só reconhecia dois caminhos de aceite: a
linha em `acceptances` (aceite pelo link público) e a marcação manual. A assinatura pela
ZapSign não é nenhum dos dois — o webhook grava `acceptedAt`, `acceptedVersion` e
`acceptanceSource = 'zapsign'` no contrato, sem criar `acceptances` —, então o card caía no
`else` e escrevia "Aguardando assinatura" logo acima de "Assinado pelas duas partes". Agora
`signature.status === 'signed'` é o primeiro estado da cadeia e aparece em destaque (caixa
verde, ícone, data da última assinatura e versão assinada); os outros seguem como eram.

**Fim de processo é fim de tela.** Com a assinatura concluída e o contrato inalterado desde
então, somem os links de assinatura (ninguém mais tem o que assinar ali), o botão "Gerar
novo link de assinatura", o atalho "A cliente já assinou fora do sistema" e o bloco de
pendências. Contrato alterado depois da assinatura (`needsAcceptance` com `acceptedVersion`)
mantém o aviso e o botão: ali o link novo é necessário.

**A via assinada entra no lugar do texto.** O PDF assinado pelas duas partes já era baixado
e guardado pelo webhook (a URL da ZapSign expira em 60 minutos), com SHA-256 e tamanho, mas
nenhuma tela o oferecia: `hasSignedFile` existia no schema sem uso, e o "Baixar PDF" gera a
via do sistema, sem as assinaturas. Nova query `contractSignedDocument` devolve nome,
base64, SHA-256, tamanho e a data da última assinatura; na tela, o card "Texto do contrato
(versão N)" vira "Via assinada pelas duas partes", com o PDF no iframe (mesmo padrão da
prévia do formulário), botão "Baixar via assinada" e o texto da versão recolhido num
`<details>`, para conferência.

## Decisões

- **Status pelo pedido, não pelo contrato.** Dava para ler `acceptanceSource === 'zapsign'`
  no contrato, mas o card já consulta o pedido e é ele que sabe de quem falta assinar. O
  contrato só é consultado na tela do documento, para decidir se vale pedir o PDF.
- **Segunda tentativa de baixar a via.** Se o download do webhook tiver falhado (ele é
  tolerante de propósito, para não perder a assinatura), `signedDocument` busca uma vez na
  ZapSign e guarda. Sem isso, uma falha de rede de um segundo deixaria o contrato sem via
  para sempre.
- **O texto da versão continua na tela**, recolhido. É o que casa com o SHA-256 gravado no
  contrato; esconder de vez tiraria a conferência de quem precisa dela.
- **Rótulo do "Baixar PDF"**: passou a considerar `acceptedAt`, não só `acceptances`. O
  backend já monta esse PDF sem o carimbo de "documento não aceito" quando há
  `acceptedVersion`, então "(não aceito)" num contrato assinado era só a tela mentindo.

## Verificação

- `npx vitest run src/features/bridal` → 27 arquivos, 254 testes (3 novos).
- `npx jest --config jest-integration.config.ts --runInBand test/integration/phase16-zapsign-signature.e2e.spec.ts` → 15/15 (2 novos: a via disponível depois do `doc_signed`, com SHA-256 e nome, e nenhuma via sem assinatura concluída).
- `tsc` limpo em backend e frontend; `eslint` limpo em `src/contracts/signature`, no spec da fase 16 e nos arquivos tocados do frontend.
- Playwright: `contrato-pela-noiva`, `noivas-contrato` e `debutante-contrato`.

## O que não entrou

- **Aviso de assinatura.** A tela continua sem atualizar sozinha: para saber que a noiva
  assinou é preciso abrir o contrato. Alerta/notificação ficou de fora.
- **Selo na lista de contratos.** "Ativo" segue sem distinguir assinado de marcado na mão.
- **Reativar grupo** (herdado do 261224-grp): cancelar contrato ainda é caminho sem volta.

## Emenda (24/12/2026): o mesmo destaque nos outros caminhos

A pedido do usuário, o contrato marcado como **assinado fora do sistema** passou a usar o
mesmo destaque da assinatura eletrônica, e o aceite pelo link próprio foi junto: os três
caminhos agora são uma linha verde com o ícone e a data. Como consequência, "Gerar link de
assinatura" e "A cliente já assinou fora do sistema" também somem no contrato marcado na
mão — ali o link não resolve nada. Contrato alterado depois segue reabrindo os botões.
