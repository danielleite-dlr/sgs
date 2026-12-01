# Gestor Beauty — extensão do WhatsApp Web

Painel do Comercial dentro do WhatsApp Web (Chrome, Manifest V3), no modelo da extensão do Atimos CRM.
Ao abrir uma conversa, mostra o lead e o negócio do Gestor Beauty: etapa, data do evento, pacote,
desconto, valor final, responsável, lembretes de hoje/atrasados e o histórico, e registra ligação,
WhatsApp (inclusive mensagens selecionadas na conversa) e observações. Contato que não está no
Comercial pode ser cadastrado na hora (lead + negócio na primeira etapa, origem WhatsApp).

## Instalar (pessoa usuária)

1. No Gestor Beauty: **Comercial › Extensão WhatsApp** › Baixar a extensão (.zip) e descompactar.
2. No Chrome: `chrome://extensions` › ligar **Modo do desenvolvedor** › **Carregar sem compactação** › escolher a pasta.
3. Na mesma tela do Gestor Beauty, **Gerar token**, copiar e colar nas opções da extensão › Testar › Salvar.
4. Recarregar o WhatsApp Web.

## Como funciona

| Parte | Onde roda | O que faz |
|---|---|---|
| `lib/wa-js.js` + `page/injected.js` | página do WhatsApp (world MAIN) | descobre o chat aberto (nome, telefone real mesmo em `@lid`) e avisa por `postMessage` |
| `content/*.js` | world isolado da extensão | painel em Shadow DOM fechado, botão de mensagens selecionadas |
| `background.js` | service worker | única parte com o token; chama `/public/whatsapp-ext/*` |
| `popup/`, `options/` | páginas da extensão | status e configuração (URL + token) |

O token é pessoal (gerado por cada pessoa no Gestor Beauty, só o hash fica no banco). Toda chamada
roda como essa pessoa: mesma organização, mesmo acesso e a mesma visibilidade do app.

## Desenvolvimento

- Testes: `node --test apps/whatsapp-extension/test/` (jsdom vem do `apps/frontend`).
- Pacote: `SGS_URL=https://... ./scripts/build-whatsapp-extension.sh` gera
  `apps/frontend/public/downloads/gestor-beauty-whatsapp.zip` (o deploy roda isso).
- Backend: `apps/backend/src/commercial/whatsapp-ext/`.
