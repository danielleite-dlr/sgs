# Fase 16 — Assinatura eletrônica pela ZapSign (resumo)

**Pedido:** "preciso que a integração com o ZipSign seja possível em algum canto para que
eu consiga enviar automaticamente via api", detalhado pela usuária como: botão **"Gerar
link de assinatura"**, envio em segundo plano e os links (cliente e studio) na tela, com
botão de copiar.

A plataforma é a **ZapSign**; "ZipSign" não existe como API brasileira. Confirmado com a
usuária antes de começar.

## O que mudou

**Banco** (`20261222200000_zapsign_signature`) — `contract_settings` ganhou
`zapsign_api_token`, `zapsign_sandbox`, `zapsign_signer_name`, `zapsign_signer_email` e
`zapsign_webhook_secret`. Tabelas novas `contract_signature_requests` (um envio: versão
enviada, `doc_token`, status, sandbox, bytes do PDF assinado) e
`contract_signature_signers` (`party` = contractor|studio, `sign_url`, status), ambas com
RLS + policy `tenant_isolation` e `GRANT` para `sgs_app`.

**Backend** — `ZapSignClient` (criar documento, consultar, baixar o assinado; timeout de
20 s, erros traduzidos, nada do token nem do PDF em log); `ContractSignatureService` com
`generate` e `latest`; resolver com `@RequireAccess('NOIVAS_CONTRATOS')` +
`contract.read`/`contract.write`; `ZapSignWebhookController` em
`POST /public/zapsign/webhook/:orgId`.

**Frontend** — o cartão do contrato virou "Assinatura do contrato": botão "Gerar link de
assinatura", os dois links com botão de copiar, o estado de cada signatário e o aviso de
sandbox. A credencial fica numa **aba própria, "Integrações"**, em Contratos.

## Decisões

- **A configuração da integração é só da integração.** Primeiro a seção entrou na aba
  Contratos > Configurações, junto com dados do studio, prazos e textos. A usuária cortou
  isso: aba "Integrações" própria, e a de Configurações volta a ser só do contrato. Vale
  como regra daqui para frente, e há teste em `contracts-page.test.tsx` que falha se a
  ZapSign reaparecer em Configurações.
- **O token nunca volta ao frontend.** A API devolve `configured` e os 4 últimos
  caracteres. Quem precisar trocar cola outro por cima; apagar o token apaga junto o
  segredo do webhook, porque credencial revogada não deve deixar callback de pé.
- **A chamada HTTP fica fora da transação.** Segurar conexão do banco esperando serviço
  externo trava o pool. O preço é um documento solto na ZapSign se a gravação falhar
  depois — daí o `external_id` levar o id do contrato.
- **A empresa vai na URL do callback.** A ZapSign não manda nada que diga de quem é o
  evento, e as tabelas têm `FORCE ROW LEVEL SECURITY`: sem tenant na sessão não há como
  procurar o documento para descobrir a dona. O id na URL não autoriza nada — quem
  autentica é o header secreto, comparado em tempo constante.
- **`send_automatic_email: false` e `disable_signer_emails: true`.** Quem entrega o link
  é a usuária, como ela pediu — e assim a ZapSign não cobra envio.
- **Sandbox avisa na cara.** Todo lugar que mostra link diz que ali nada tem valor
  jurídico; não pode depender de a pessoa lembrar em que ambiente está.

## Verificação

- Integração `phase16-zapsign-signature.e2e.spec.ts`: **9/9** — token que não vaza, envio
  sem token, envio sem signatário do studio, envio completo (endpoint, header, corpo),
  webhook com segredo errado, documento assinado + reenvio do mesmo evento, assinatura de
  um só signatário, apagar o token, e-mail inválido.
- `contract-settings-tab.test.tsx`: **5 testes novos**; `contract-detail.test.tsx`: **2**.
- Backend: **1108 testes unitários**, `tsc` e `eslint` verdes. Suítes de contrato de fases
  anteriores (core, settings, públicos, versão, prévia): **73 testes**, verdes.

## Erro cometido no caminho

O primeiro commit da fase quebrou o CI no job `e2e`: dois testes do Playwright clicavam em
"Gerar link de aceite" e liam a URL num campo que a fase substituiu. Eu havia rodado jest
e vitest, não o Playwright. Os testes passaram a gerar o link pela mutation
(`generateAcceptLink`), já que o aceite por link do sistema continua de pé no backend e é
o que eles cobrem; o botão da tela, agora, manda para um serviço externo que o E2E não
chama.

## Achado fora do pedido

Os testes unitários acusaram que `commissionPayment.write` (quick 261222-cpg, já no ar)
não tinha entrado no catálogo de módulos — eu não havia rodado a suíte unitária naquele
quick. Corrigido aqui: a permissão entra no módulo "comissoes".

## Emenda — o webhook se cadastra sozinho

**Por quê:** a pergunta foi sobre escala. "Outros players que possam vir utilizar o gestor
Beauty, que tenham conta na ZapSign" teriam que entrar no painel deles e copiar URL e
segredo à mão. Esse passo some.

**Como:** ao salvar um token novo, o sistema chama
`POST /api/v1/user/company/webhook/` na conta de quem salvou, uma vez para `doc_signed` e
outra para `doc_refused`, com a URL da empresa e o cabeçalho `X-SGS-Webhook-Secret`. O id
devolvido fica em `contract_settings.zapsign_webhook_id`, que é o que evita cadastrar de
novo quando a tela é salva outra vez.

**Três cuidados:**

- A chamada roda **fora** da transação que grava o token, e falhar nela não derruba o
  salvamento: o motivo vai para `zapsign_webhook_error` e a tela volta a mostrar as
  instruções manuais. Credencial salva é credencial salva.
- Token diferente pode ser de outra conta, então o id guardado é descartado junto — o
  webhook de lá não vale aqui.
- Endereço local (`localhost`, `127.*`, redes privadas) não é alcançável dos servidores
  da ZapSign: em desenvolvimento o sistema nem tenta.

O `ZapSignClient` saiu do `ContractAcceptanceModule` para um `ZapSignModule` próprio,
importado pelos dois — `ContractSettingsService` vive no `ContractsModule`, e sem isso um
módulo importaria o outro em ciclo.

O callback também passou a aceitar o segredo como `?secret=`, além do cabeçalho: é como a
ZapSign é cadastrada no outro sistema do Daniel, e quem cadastra à mão nem sempre tem onde
pôr cabeçalho. A tela mostra as duas formas, com o aviso de que o segredo na URL fica
gravado no log do servidor.

## O que falta para usar de verdade

1. A usuária cria a conta na ZapSign e cola o token em Contratos > Integrações. O aviso de
   assinatura se cadastra sozinho na conta dela; se a ZapSign recusar, a tela explica e
   mostra o que cadastrar à mão.
2. Quando passar do teste para valer, desmarcar "usar o ambiente de teste".

## O que não entrou

- Assinatura em ordem (cliente primeiro, studio depois): a API suporta
  (`signature_order_active`), mas a usuária escolheu os dois ao mesmo tempo.
- Envio por e-mail/WhatsApp pela própria ZapSign.
- Tela para baixar o PDF assinado guardado (os bytes já ficam salvos).
- A página pública de aceite continua de pé para os contratos já aceitos por ela;
  histórico não se reescreve.
