# 261224-rub — A assinatura carimbada sobre a linha (rubricas da ZapSign)

**Pedido:** depois de eu explicar o que é posicionar rubricas, "faz isso".

## O que estava acontecendo

A integração mandava o PDF e os signatários, e só. Sem posicionamento, a ZapSign registra
a assinatura na página de assinaturas que ela anexa ao fim — a linha "CONTRATANTE" do nosso
contrato ficava vazia no documento assinado.

A API deles tem um endpoint próprio para isso: `POST /docs/{token}/place-signatures/`, com
as rubricas em **porcentagem da página** e origem no canto inferior esquerdo; `page` começa
em 0 e cada rubrica aponta um `signer_token` devolvido na criação do documento.

## Tarefas

1. O renderizador passa a registrar onde reservou cada assinatura (página e pontos).
   verify: `npx jest --config jest.config.ts src/contracts/acceptance`
2. Converter esses pontos em rubricas da ZapSign (porcentagem, origem embaixo, página
   0-based), sem deixar a assinatura passar da borda.
   verify: `npx jest --config jest.config.ts src/contracts/signature/zapsign-rubricas.spec.ts`
3. Chamar o endpoint depois de criar o documento, sem derrubar o envio se ele falhar.
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/phase16-zapsign-signature.e2e.spec.ts`

## Decisões

- **A posição vem do render, não de medidas fixas.** Cláusulas mais longas empurram o
  bloco de assinaturas para outra página; só o renderizador sabe onde ele parou.
- **Tamanho recomendado pela ZapSign** (19,55 × 9,42 % para A4 vertical), centrado sobre a
  linha. A largura da linha (40 % da folha) daria uma assinatura exagerada.
- **Falha no posicionamento não desfaz o envio.** O documento já existe e os links valem;
  sem rubrica, a assinatura volta a cair na página da ZapSign. Fica um aviso no log.

## Fora de escopo

- Âncoras por texto (`signature_placement`), o outro caminho da API.
- Reposicionar documentos já enviados.
