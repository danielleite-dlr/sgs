---
quick_id: 261201-wx1
status: complete
---
# Quick 261201-wx1: Extensão do WhatsApp Web para o SGS

## Entregue
- **Backend** (`src/commercial/whatsapp-ext/`): tabela `commercial_extension_tokens` (RLS, só hash SHA-256, um ativo por membro); GraphQL `commercialExtensionToken`, `generateCommercialExtensionToken`, `revokeCommercialExtensionToken`; REST `/public/whatsapp-ext/{ping,lookup,leads,leads/:id/phone,deals/:id,interactions,reminders/:id/complete}` com Bearer, throttle 120/min, rodando como o membro do token (org suspensa, membro inativo ou sem Leads/Pipeline = bloqueado; só leitura sem `commercial.write`). Reusa os serviços do Comercial (histórico automático, follow-up, visibilidade da atendente).
- **Extensão** (`apps/whatsapp-extension`, MV3): wa-js + `page/injected.js` no world MAIN só detectam o chat; painel em Shadow DOM fechado no world isolado; token só no service worker. Painel: lead, telefone (copiar/salvar), negócio(s), etapa (salva na hora), data, pacote, desconto, valor final, responsável (gestão), tempo na etapa, prazo estourado, lembretes hoje/atrasados com Resolver, histórico, Registrar Ligação/WhatsApp/observação, mensagens selecionadas → registro, cadastro de lead + negócio quando não encontra (liga a cliente do salão pelo telefone). Popup e opções (URL + token + testar).
- **SGS**: página Comercial › Extensão WhatsApp (download, passo a passo, gerar/copiar/revogar token); menu com `accessAny` (Leads ou Pipeline); `DERIVED_MENU_IDS` no catálogo.
- **Deploy**: `scripts/build-whatsapp-extension.sh` gera `/downloads/gestor-beauty-whatsapp.zip` com a URL do ambiente; `deploy-staging.sh` chama antes do build.

## Verificação
- Backend: tsc, eslint; unit 938/938; integração Comercial 174/174 (inclui `phase13-whatsapp-extension`, 12 casos).
- Frontend: tsc, eslint, vite build; vitest comercial+menu+config 148/148.
- Extensão: `node --test apps/whatsapp-extension/test/` 15/15 (formatação + painel no jsdom).
- Não testado num Chrome real com o WhatsApp Web.
