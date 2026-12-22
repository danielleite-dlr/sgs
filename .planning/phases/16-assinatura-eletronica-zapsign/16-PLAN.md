# Fase 16 — Assinatura eletrônica pela ZapSign

**Pedido:** "preciso que a integração com o ZapSign seja possível em algum canto para que
eu consiga enviar automaticamente via api" — na prática: botão **"Gerar link de
assinatura"**, que em segundo plano manda o contrato para a ZapSign e devolve na tela os
links de assinatura (cliente e studio), cada um com botão de copiar.

A plataforma é a **ZapSign** (zapsign.com.br); "ZipSign" não existe como API brasileira.

## Decisões da usuária

| Pergunta | Resposta |
|---|---|
| Plataforma | ZapSign |
| Relação com o aceite atual | **Substitui**: o contrato passa a valer pela assinatura na ZapSign |
| Disparo | Botão "Gerar link de assinatura"; envio em segundo plano; links na tela com copiar |
| Token da API | **Tela de configurações**, por empresa — a usuária cola, ninguém mais precisa vê-lo |
| Ambiente | **Sandbox primeiro**, conta real depois |
| Signatários | **Dois**: a cliente e a Jéssica, com o e-mail do studio |

## O que a API dá (docs.zapsign.com.br, lida em 22/12/2026)

- `POST https://api.zapsign.com.br/api/v1/docs/`, `Authorization: Bearer <token>`.
- Corpo: `name`, `base64_pdf` (sem o prefixo `data:`), `signers[]`, `external_id`,
  `lang: "pt-br"`, `disable_signer_emails`.
- Cada signatário: `name`, `email`, `phone_country`/`phone_number`, `auth_mode`,
  `send_automatic_email` (padrão **false** — é o que queremos: nós damos o link),
  `require_cpf`/`cpf`, `external_id`.
- Resposta: `token` do documento e, em cada signatário, `token` + **`sign_url`**
  (`https://app.zapsign.com.br/verificar/{signer_token}`) — é o link que a tela vai
  mostrar.
- `GET /api/v1/docs/{doc_token}/` devolve o status (`pending`/`signed`) e `signed_file`
  (URL que **expira em 60 minutos** — nunca guardar como definitiva).
- Webhooks: `doc_signed` dispara **a cada signatário**; o documento só está concluído
  quando `status === "signed"` no nível do documento. **Não há HMAC**: a validação
  oficial é cadastrar um header secreto nosso no webhook e conferir na entrada.

**Não confirmado na documentação** (tratar com cuidado no código): URL base da API em
sandbox (só o painel `sandbox.app.zapsign.com.br` está documentado), limite de tamanho do
`base64_pdf`, rate limit, e se webhook entra no plano gratuito.

## Etapas

### 16-01 — Configuração e credencial
- Campos novos em `contract_settings`: `zapsign_api_token`, `zapsign_sandbox` (bool),
  `zapsign_signer_name`, `zapsign_signer_email` (quem assina pelo studio),
  `zapsign_webhook_secret` (gerado por nós).
- O token **nunca volta ao frontend**: a query devolve `zapsignConfigured` (bool) e os 4
  últimos caracteres. Gravar substitui; apagar limpa.
- Aba Configurações de Contratos ganha a seção "Assinatura eletrônica".
- verify: `npx jest --config jest.config.ts src/contracts` e vitest da tela

### 16-02 — Cliente da ZapSign e envio
- `zapsign.client.ts`: `createDocument`, `getDocument`. Timeout, erro traduzido para
  pt-BR, e **nenhum log do token nem do PDF**.
- Tabela `contract_signature_requests` (uma por envio): `contract_id`, `version_id`,
  `provider` ('zapsign'), `doc_token`, `status`, `sandbox`, `created_by`, `created_at`;
  e `contract_signature_signers`: `request_id`, `party` ('contractor'|'studio'),
  `name`, `email`, `signer_token`, `sign_url`, `status`, `signed_at`. RLS nas duas.
- O PDF sai de `pdfDataForOwner` + `ContractPdfService.render` — já existe.
- verify: integração nova com a API mockada

### 16-03 — Mutation e tela
- `generateContractSignatureLink(contractId)`: valida a prontidão do contrato (mesmo
  `ContractReadiness` do aceite), gera o PDF, cria o documento, grava e devolve os dois
  links. Permissão de escrita de contrato + `@RequireAccess('NOIVAS_CONTRATOS')`.
- `ContractLinkCard` passa a oferecer "Gerar link de assinatura", com os dois links e
  botão de copiar em cada um, e o estado de cada signatário.
- verify: vitest do card + integração da mutation

### 16-04 — Webhook e conclusão
- `POST /public/zapsign/webhook`, `@Public()`, validado pelo header secreto da etapa
  16-01 (comparação em tempo constante) e **idempotente** (o mesmo evento chega mais de
  uma vez quando não devolvemos 200).
- `doc_signed` com `status === 'signed'` fecha o contrato: marca assinado e ativo, como o
  aceite fazia. `doc_refused` registra a recusa.
- Baixar `signed_file` na hora do evento e guardar o PDF assinado — a URL expira em 1 h.
- verify: integração cobrindo evento repetido, header errado e assinatura parcial

### 16-05 — Aceite antigo sai de cena
- O botão "Gerar link de aceite" sai da tela; a página pública de aceite continua de pé
  **para os contratos já aceitos por ela** (histórico não se reescreve).
- verify: suíte de contratos inteira

## Riscos

- **Validade jurídica**: a partir daqui o que vale é o documento da ZapSign. Enquanto o
  token for de sandbox, nada assinado tem valor — por isso a tela precisa dizer, em todo
  lugar que mostra link, que está em ambiente de teste.
- **Webhook sem HMAC**: o segredo no header é o único controle. Ele não pode ser o token
  da API, e o endpoint precisa de rate limit como o de aceite público.
- **Custo por documento**: cada envio pode ser cobrado no plano da conta. O botão não
  pode disparar sozinho nem reenviar sem confirmação.
