---
phase: quick-261218-mrc
plan: 01
subsystem: frontend, backend-email, mobile, extensão
tags: [marca, gestor-beauty, branding, tipografia, sora, open-graph, e-mail]
requires: [quick-261127-oea]
provides:
  - interface inteira na Sora, sem Inter e sem Source Serif 4
  - produto chamado Gestor Beauty em tudo que a pessoa vê
  - e-mail transacional com logo, cor e botão da marca
  - preview de link (Open Graph) com imagem social 1200x630
  - logo e símbolo de fundo escuro disponíveis via `tone`
affects: [apps/frontend, apps/backend, apps/mobile, apps/whatsapp-extension]
key-files:
  created:
    - apps/backend/src/email/email-layout.ts (+ email.service.spec.ts)
    - apps/frontend/public/og-gestor-beauty.png
    - apps/frontend/public/email/logo-gestor-beauty.png
    - apps/frontend/src/assets/marca/{logo-horizontal-fundo-escuro,simbolo-branco}.svg
  modified:
    - apps/frontend (index.html, tailwind.config.ts, globals.css, 46 arquivos com font-serif,
      pt-BR.json, lib/brand.ts, Logo, BrandMark, TopHeader, ChatBubble, GlobalSearchSheet,
      AdminPage, AdminClientsPage, páginas com document.title, testes de tipografia e de marca)
    - apps/backend (email.service.ts, identity/members.service.ts)
    - apps/mobile (www/offline.html; dois drawables do Capacitor removidos)
    - apps/whatsapp-extension (popup.css, content/sidebar.js)
decisions:
  - D-26 fica substituído na fonte: Sora no texto e nos títulos, Source Serif 4 sai do produto
    (decisão da usuária em 18/12 — "a Sora vamos utilizar na marca no site e a UI acompanha")
  - A chave `serif` sai do fontFamily do Tailwind, para `font-serif` não voltar por engano;
    a varredura sem-cor-antiga passa a barrar Inter, Source Serif e font-serif
  - `BrandTone` mora em `lib/brand.ts`, não no componente de auth: BrandMark é de layout e não
    deve depender de uma feature
  - og:url e og:image com domínio absoluto de hoje; muda quando a fase 15 definir o endereço
metrics:
  tasks: 8
  completed: 2026-12-18
---

# Quick 261218-mrc: marca Gestor Beauty — nome, fonte Sora e ativos que faltavam

Fecha o que o 261127-oea deixou de fora: a interface passa a falar a língua da marca (nome e
tipografia), o e-mail transacional ganha identidade, o link ganha preview e entram os ativos de
fundo escuro que o site institucional vai pedir.

## Commits

| Tarefa | Commit | Resumo |
| --- | --- | --- |
| 1, 2, 3, 5 | 4e60ba8 | Sora no lugar de Inter/Source Serif, 72 `font-serif` fora, renome SGS → Gestor Beauty e Open Graph com imagem social |
| 4 | 89fecd0 | `email-layout.ts` com papel, cartão, logo e botão roxo; os três e-mails passam a usá-lo |
| 6, 7 | e9e852c | SVGs de fundo escuro com a prop `tone`, `#9333ea` → `#A855F7` na extensão, drawables do Capacitor removidos |

## Gates

- Frontend: suíte completa **208 arquivos / 1565 testes, 0 falhas**; `tsc --noEmit` limpo;
  `eslint src --max-warnings=0` limpo.
- Backend: `jest src/email src/identity` 6 suítes / 43 testes; `tsc --noEmit` limpo.
  A spec nova cobre assunto sem "SGS", logo, botão, link e escape de HTML no nome do salão.
- Mobile: `check-config` OK (51 verificações) depois de remover os dois drawables.
- Extensão: `grep` sem `#9333ea`.
- Prints conferidos (login no computador e no celular, landing, e-mail de convite renderizado).

## Verificação da fonte

No navegador, com a página servida: `document.fonts.check('16px Sora')` dá `true`, o
`font-family` do body e do h1 é `Sora, ui-sans-serif, system-ui, sans-serif` e o título vem em
600. Prints em `prints/login-desktop.png`, `login-celular.png`, `landing-hero.png` e
`email-convite.png` (scratchpad da sessão, não versionados).

## Risco do plano: medido, não se confirmou

O plano previa que a Sora, mais larga que a Inter, pudesse apertar tabela densa. Medi a mesma
página com as duas fontes (`font-family` forçado e Inter carregada): altura dos cartões
`46/46` e `100/100` e altura da navegação `48,34 px` **idênticas** nas duas. A geometria dessas
telas vem de linha de grade fixa, não da fonte. Nenhum ajuste de token foi preciso.

## Deviations from Plan

**1. [Rule 1 - Bug] Limpeza de espaço em branco quebrou a indentação de 46 arquivos**
- **Found during:** Tarefa 2 (remover `font-serif`)
- **Issue:** o regex que tirava espaço duplo depois da classe pegava a indentação de qualquer
  linha com aspas; o diff foi de 3387 linhas em vez de 77.
- **Fix:** `git checkout -- src/`, repetido só com a remoção do token. Diff final: 77 linhas.

**2. [Rule 3] Mais ocorrências de "SGS" do que a análise tinha listado**
- `AdminClientsPage` (texto de credenciais copiado para a área de transferência),
  `DashboardPlaceholder` ("SGS Ajuda"), `menu-config.ts` e quatro testes que travavam o texto
  antigo (`router`, `casco`, `member-dialogs`). Todos renomeados na mesma tarefa.

**3. [Rule 3] `BrandTone` saiu do componente de auth**
- A primeira versão exportava o tipo de `features/auth/components/Logo`, e `BrandMark`
  (componente de layout) passava a depender de uma feature. Movido para `lib/brand.ts`.

**4. [Rule 3] Agrupamento dos commits refeito**
- As remoções do Android tinham ficado no primeiro commit por já estarem no index, e não no
  terceiro, que as descreve. Nada havia sido enviado: `reset --soft` e os três commits refeitos
  com o agrupamento certo.

## Known Stubs

Nenhum.

## Para o usuário

- O staging precisa de deploy para o web refletir a fonte, o nome e o preview de link.
- O preview só aparece depois do deploy: o crawler do WhatsApp lê a URL pública.
- O APK não foi buildado; a limpeza dos drawables não muda o ícone, que já vinha dos `@mipmap`.
- `apps/frontend/public/email/logo-gestor-beauty.png` precisa estar servido para o logo aparecer
  no e-mail; cliente que bloqueia imagem mostra "Gestor Beauty" no lugar.

## Achado fora de escopo

Na agenda-exemplo do hero da landing, os cartões de uma linha só (`CONCLUÍDO/Helena Prado`,
entre outros) aparecem cortados: três linhas de texto dentro de uma linha de grade de 54 px com
`overflow-hidden`. **É anterior a este quick** — a medição com Inter e com Sora deu a mesma
altura. Não entrou aqui para não misturar com a troca de fonte.

## Self-Check: PASSED

Commits 4e60ba8, 89fecd0 e e9e852c existem; `grep` por "SGS" em apps/ só devolve comentário,
log e identificador de código; `grep` por `font-serif`, `Inter` e `Source Serif` em
apps/frontend/src não devolve nada fora da regex da própria varredura; os temporários
(`zz-*.mjs` em apps/e2e) foram apagados e o Vite da sessão foi encerrado.
