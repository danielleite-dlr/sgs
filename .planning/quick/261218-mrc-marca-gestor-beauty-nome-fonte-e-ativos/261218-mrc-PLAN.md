# 261218-mrc — Marca Gestor Beauty: nome, fonte Sora e ativos que faltavam

**Pedido:** "esses são os arquivos e diretrizes da marca. Consegue olhar nossa aplicação e
analisar se precisamos ajustar algo?" → análise apontou 6 pontos → "faz tudo num quick só,
incluindo o renome pra Gestor Beauty, a Sora vamos utilizar na marca no site e a UI acompanha"
→ escolha de tipografia: **Sora em tudo, Source Serif 4 sai**.

## Situação antes
A marca entrou no quick 261127-oea (logo, paleta, favicon, ícones PWA, Android). O que ficou
de fora:

- **Nome.** A interface ainda chama o produto de "SGS": `appName` e 15 títulos de aba no
  `pt-BR.json`, "Suporte SGS", "Buscar páginas no SGS", "Admin SGS", fallback de `brandName`,
  assunto dos e-mails transacionais e a mensagem de membro já cadastrado. O logo diz
  "gestor beauty" e a aba do navegador diz "Clientes — SGS".
- **Fonte.** D-26 (06/11, anterior à marca) fixou Inter no texto e Source Serif 4 em h1/h2.
  A marca é Sora. Decisão da usuária em 18/12: a UI acompanha a marca, Sora em tudo.
- **E-mails.** `<p>` cru, sem logo, sem cor, sem assinatura — é o primeiro contato de quem
  recebe convite para a equipe.
- **Open Graph.** `index.html` não tem `og:*`; link colado no WhatsApp sai sem preview.
- **Ativos.** `src/assets/marca/` tem 2 dos 13 SVGs; faltam as versões de fundo escuro, e já
  existe superfície `bg-primary-900` em uso (faixa do topo e LandingFacts).
- **Extensão.** `#9333ea` (roxo fora da paleta) no gradiente do cabeçalho; a varredura
  `sem-cor-antiga` só cobre `apps/frontend/src`.
- **Android.** `drawable/ic_launcher_background.xml` (#26A69A) e `drawable-v24/
  ic_launcher_foreground.xml` (robô do Android) são restos do Capacitor; não são
  referenciados (o adaptive icon aponta para `@mipmap`), só confundem.

## Tarefas

1. **Fonte Sora no frontend.** `index.html`: link do Google Fonts para
   `Sora:wght@400;500;600;700`, sem Inter e sem Source Serif 4. `tailwind.config.ts`:
   `sans: ['Sora', …]` e a chave `serif` sai do `fontFamily`. `globals.css`: a regra
   `h1, h2` perde o `font-family` e mantém `font-weight: 700`.
   verify: `npx vitest run src/styles/__tests__/tokens-gestor-beauty.test.ts` (asserções de
   fonte atualizadas para Sora na mesma tarefa)

2. **Tirar `font-serif` dos 73 pontos.** Remoção da classe em `src/**` (os tokens
   `headline-*`, `display*` e `heading` já trazem `fontWeight: 600`; onde a classe vinha
   sozinha, entra o peso explícito). `sem-cor-antiga.test.ts`: a regex de fonte antiga passa
   a barrar `Inter`, `Source Serif`, `Public Sans` e `font-serif`.
   verify: `npx vitest run src/styles/__tests__/sem-cor-antiga.test.ts` e
   `npx vitest run src/components/ui/__tests__/superficies-gestor-beauty.test.tsx`

3. **Renome SGS → Gestor Beauty no frontend.** `pt-BR.json` (`appName` e os 15
   `pageTitle`/`tab`), `document.title` hardcoded (`ChangePasswordPage`, `ClienteEditPage`,
   `ClienteDetailPage`, `ClienteNovoPage`, `PerfisAcessoPage`, `AdminPage`), `ChatBubble`
   ("Suporte Gestor Beauty"), `TopHeader` e `GlobalSearchSheet` ("Buscar páginas no Gestor
   Beauty", incluindo o `aria-label`), fallback de `brandName` em `lib/brand.ts`,
   `FinancialSubPages` e `.env.example` (`VITE_APP_NAME`).
   verify: `npx vitest run src/lib/__tests__/brand.test.ts src/__tests__/router.test.tsx src/components/layout/__tests__/casco-gestor-beauty.test.tsx`

4. **Renome e e-mails de marca no backend.** Assuntos sem "SGS"; `members.service.ts`
   ("já tem conta no Gestor Beauty"). Um helper de layout em `email/email-layout.ts`:
   tabela HTML centrada, papel `#F7F6F3`, cartão branco com borda, logo horizontal em PNG
   (servido pelo `FRONTEND_URL`, com `alt="Gestor Beauty"`), botão `#7E22CE` com texto
   branco, rodapé em cinza; os três e-mails (verificação, convite, pendências de contrato)
   passam a usar o helper, com o `text:` mantido. O `escapeHtml` já existente cobre o que
   vem de fora.
   verify: `npx jest --config jest.config.ts src/email` (spec nova cobrindo assunto sem
   "SGS", logo, botão e escape)

5. **Imagem social e Open Graph.** `apps/frontend/public/og-gestor-beauty.png` 1200×630
   gerado com sharp a partir de `logo-horizontal-principal.svg` sobre `#F7F6F3`;
   `index.html` ganha `og:type`, `og:site_name`, `og:title`, `og:description`, `og:image`
   (+`:width`/`:height`), `og:url` e `twitter:card=summary_large_image`. URL absoluta do
   domínio de hoje (`https://sgs.jessicaseixasmakeup.com.br`).
   verify: `npx vitest run src/styles/__tests__/tokens-gestor-beauty.test.ts` (asserção das
   metas) e conferência do arquivo gerado (1200×630)

6. **SVGs de fundo escuro no frontend.** Copiar `logo-horizontal-fundo-escuro.svg` e
   `simbolo-branco.svg` de `docs/marca/gestor-beauty/svg/` para `src/assets/marca/`;
   `Logo` e `BrandMark` ganham a prop `tone?: 'claro' | 'escuro'` (padrão `claro`) que
   escolhe o arquivo. Nenhum chamador de hoje muda de aparência.
   verify: `npx vitest run src/components/layout/__tests__/casco-gestor-beauty.test.tsx`

7. **Extensão e restos do Capacitor.** `popup/popup.css` e `content/sidebar.js`: o
   `#9333ea` do gradiente vira `#A855F7`. Apagar
   `apps/mobile/android/app/src/main/res/drawable/ic_launcher_background.xml` e
   `drawable-v24/ic_launcher_foreground.xml`; `offline.html` perde a referência a
   'Source Serif 4' (segue em fonte de sistema: a tela abre sem rede).
   verify: `node scripts/check-config.mjs` em `apps/mobile` e `grep` sem `#9333ea` em
   `apps/whatsapp-extension`

8. **Varredura final.** `npx tsc --noEmit` nos dois apps, suíte completa do frontend, jest
   do backend nos módulos tocados e prints de login/agenda/comanda em Sora.
   verify: `npx vitest run` em `apps/frontend` e `npx tsc --noEmit -p tsconfig.json` nos dois

## Risco conhecido
Sora é mais larga que Inter no mesmo corpo. Em tabela densa (agenda, comanda, previsão de
caixa) pode faltar espaço ou quebrar linha onde hoje cabe. Tarefa 8 confere nos prints; se
apertar, o ajuste é de `letter-spacing`/tamanho nos tokens, não volta atrás na fonte.

## Fora de escopo
- Site institucional (fase 15): aqui só entram a imagem social e os SVGs que ele vai pedir.
- `brandInitials` em `lib/brand.ts` ficou sem chamador desde o 261127-oea; não é removido aqui.
- Fonte dos PDFs de contrato (Helvetica do PDFKit) e o papel timbrado do studio.
- Fonte da extensão do WhatsApp: segue a do sistema, porque ela roda dentro do WhatsApp Web.
- Domínio do `og:url` muda quando o site institucional definir o endereço final.
