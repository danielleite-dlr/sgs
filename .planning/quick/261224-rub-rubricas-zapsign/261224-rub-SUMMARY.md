# 261224-rub — SUMMARY

## O que mudou

- `pdf-rich-text.ts`: o `LayoutProbe` ganhou `signatures: SignatureSpot[]` — página e
  pontos de cada linha de assinatura desenhada.
- `contract-layout.ts`: `drawSignatures` registra os dois espaços (contratante e studio).
- `contract-pdf.service.ts`: `renderWithSignatures` devolve o PDF **e** esses espaços; o
  `renderStructured` passou a resolver `{ buffer, probe }` em vez de só o buffer, para não
  depender do `lastProbe`, que é estado compartilhado do singleton.
- `zapsign-rubricas.ts` (novo): converte ponto do PDF (origem no topo) em rubrica da
  ZapSign (porcentagem, origem embaixo, `page` 0-based), centrada sobre a linha, com o
  tamanho recomendado para A4 vertical (19,55 × 9,42 %) e preso dentro da página.
- `zapsign.client.ts`: `placeSignatures(token, docToken, rubricas)` →
  `POST /docs/{token}/place-signatures/`.
- `contract-signature.service.ts`: depois de criar o documento, casa `signer.externalId`
  (`contractor`/`studio`) com os espaços e posiciona. Falha ali vira aviso no log e não
  desfaz o envio.

## Também neste commit

O painel passou a mostrar o documento **sem carimbo nenhum** — nem o "MODELO — preencha o
formulário…" nem o "PRÉVIA — não é o contrato final". O pedido foi literal: "a
visualização da prévia necessita ser igual o que veremos no ZapSign, sem marcação/carimbo".
O PDF que vai para a ZapSign já tinha perdido o carimbo no 261224-zap.

## Verificação

- `zapsign-rubricas.spec.ts` 4/4 · `src/contracts` **15 arquivos / 189 testes**.
- Integração: `phase16-zapsign-signature` e `phase41-contract-preview` **20/20**. O teste
  do envio agora confere as duas chamadas, a URL do `place-signatures`, os dois
  `signer_token`, `page: 1` (2ª página) e que a rubrica não passa da borda.
- Playwright `noivas-contrato` + `debutante-contrato` **11/11**.

## O que não entrou

- Âncoras por texto (`signature_placement`).
- Reposicionar documentos já enviados.

## Confirmado em produção de staging (24/12/2026)

O dono testou gerando um contrato novo e assinando pela ZapSign: a assinatura saiu
carimbada no lugar reservado. O caminho de posicionamento está validado ponta a ponta,
não só pelos testes.
