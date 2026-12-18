---
phase: 15-site-institucional
plan: 01
subsystem: site
tags: [site, landing, react, vite, tailwind, docker, nginx]
requires: []
provides:
  - App `apps/site` (site institucional do Gestor Beauty, estático)
  - Preset de marca compartilhado `packages/shared/tailwind-preset.ts`
  - Serviço `site` no docker-compose.staging.yml (porta 8091 no loopback)
affects:
  - apps/frontend/tailwind.config.ts
  - apps/frontend/src/styles/__tests__/tokens-gestor-beauty.test.ts
  - apps/frontend/src/styles/__tests__/contraste-valores.test.ts
  - docker-compose.staging.yml
tech-stack:
  added: ["@sgs/site: vite 6, react 19, react-router 7, tailwind 3.4, vitest 2.1"]
  patterns:
    - "Preset de Tailwind compartilhado: paleta num lugar, tema de cada app no seu config"
    - "Telas de exemplo orientadas a dados (array + render), não markup repetido"
    - "Abas com ARIA completo e navegação por seta, no lugar do script solto do material"
key-files:
  created:
    - packages/shared/tailwind-preset.ts
    - apps/site/** (configs, 1 página, 12 seções, 7 telas de exemplo, 12 testes)
    - apps/site/Dockerfile, apps/site/nginx.conf
  modified:
    - apps/frontend/tailwind.config.ts
    - apps/frontend/src/styles/__tests__/{tokens-gestor-beauty,contraste-valores}.test.ts
    - docker-compose.staging.yml
decisions:
  - "Site como app própria: o visitante não baixa Apollo, recharts, i18n nem service worker para ler uma página de vendas"
  - "Preset só com cores: o sistema achata sombra e raio (D-26) e o site precisa da sombra do hero e dos cantos de 14/18/28px"
  - "Fidelidade ao material aprovado, inclusive os placeholders entre colchetes, por pedido da usuária"
metrics:
  tasks: 4
  completed: 2026-12-18
---

# Fase 15 Plano 01: Fundação do site institucional — Summary

O material aprovado (HTML de 130 KB com estilo inline) virou a app `apps/site`, em React +
Tailwind com os tokens do projeto, servida por nginx em container próprio.

## O que foi feito

1. **Preset de marca** (`packages/shared/tailwind-preset.ts`): a paleta saiu do
   `tailwind.config.ts` do frontend para um preset que os dois apps consomem. Só cores — o
   sistema achata sombra e raio pelo D-26, e o site precisa da sombra do hero e dos cantos
   maiores do material. O frontend não mudou de aparência: o CSS do build continua com
   `rgb(126 34 206)` e os demais tons nos mesmos lugares.
2. **`apps/site`**: Vite + React 19 + react-router + vitest. Tokens próprios do site no
   `tailwind.config.ts` (`gb-*` para os neutros arroxeados do material, Sora/DM Sans,
   cantos de 6 a 28px, sombra do hero). Rota `/` com a home e `*` com a página de erro.
3. **Home convertida**: 12 seções (topo, hero, dores, funcionalidades, segmentos, passos,
   história, planos, depoimentos, dúvidas, CTA e rodapé) e 7 telas de exemplo do sistema
   (painel, agenda, noivas, contratos, comercial, anamnese, previsão de caixa), todas
   orientadas a dados em vez de markup repetido. Fotos e kit de marca (12 SVGs) importados.
4. **Infra**: Dockerfile com contexto na raiz do monorepo (o build lê o preset de
   `packages/shared`), nginx com `try_files $uri $uri.html $uri/ /index.html` — o
   `$uri.html` já deixa o caminho pronto para o pré-render do 15-02 — e serviço `site` no
   compose de staging, em `127.0.0.1:8091`.

## Correções de defeito feitas na conversão

Duas coisas do material que não sobreviveriam a uma conversão literal:

- **`style=&quot;` escapado** (3 ocorrências): o parser lia `&quot;width:` como nome de
  atributo e os pontos de status "Agendado" não renderizavam. Agora renderizam.
- **Abas sem semântica**: o material tinha `role="tab"` sem `aria-controls`, slides sem
  `role="tabpanel"` e nenhuma navegação por teclado. Refeitas com ARIA completo, roving
  `tabIndex` e as setas ←/→/Home/End, no mesmo padrão da landing que já existe no repo.
  Também entraram foco visível e link "Pular para o conteúdo", que o material não tinha.

## Verificação

| Verify | Resultado |
| --- | --- |
| `npx tsc --noEmit` em `apps/site` | sem erro |
| `npx vitest run` em `apps/site` | 12 testes passaram |
| `npx vite build` em `apps/site` | 371 KB de JS (114 KB gzip), 20 KB de CSS |
| `npx tsc --noEmit` em `apps/frontend` | sem erro |
| `npx vite build` em `apps/frontend` | ok; cores da marca presentes no CSS gerado |
| `npx vitest run` em `apps/frontend` | 1565 testes, 208 arquivos, todos passaram |
| `docker build` + `curl` | home 200, favicon 200, rota desconhecida cai no SPA |

## Deviations from Plan

**Dois testes de token do frontend quebraram e foram ajustados.**
`tokens-gestor-beauty.test.ts` e `contraste-valores.test.ts` leem o `tailwind.config.ts`
como texto e procuram as cores por regex; com a paleta no preset, não achavam mais nada.
Passaram a ler config + preset juntos. Os valores travados são exatamente os mesmos — nenhum
token foi afrouxado.

## Known Stubs

Tudo que o material marca entre colchetes continua à vista na página, de propósito: dias de
teste (`[X]`), preços, nº de profissionais (`[N]`), WhatsApp, e-mail, horário, razão social,
CNPJ, regra de cancelamento, importação de clientes e o bloco de depoimentos. Nada foi
preenchido com chute.

Pendências de conteúdo registradas no 15-PLAN (R-1 a R-7) seguem valendo e **não** foram
tratadas aqui, por decisão da usuária: preços e planos por nº de profissionais, copy de
autoatendimento, "ocupação de cada cadeira", "relatórios completos" e as fotos geradas por IA.

**R-12 (novo):** no funil comercial, os seis cards estão com a borda vermelha de "conversa
esfriando", inclusive os de 3 e 5 dias — o texto ao lado diz que só os parados ficam
vermelhos. Convertido como está; decidir a regra no plano de ajustes.

## Commits

| Hash | Mensagem |
| --- | --- |
| de39140 | refactor(design-system): paleta da marca em preset compartilhado |
| 5a1b71a | feat(site): site institucional do Gestor Beauty em app própria |
| b76efd4 | chore(infra): serviço do site no compose e no deploy de staging |
| 0acf418 | fix(build): contexto de build na raiz para o frontend achar o preset |

## Incidente no deploy

O primeiro deploy falhou ao construir a imagem do frontend: o Dockerfile dele tinha
contexto `./apps/frontend`, onde `packages/shared` não existe, e o `tsc -b` do `pnpm build`
não achava o preset. O verify do plano era `tsc --noEmit -p tsconfig.json`, que **não**
cobre o `tailwind.config.ts` — por isso passou local e quebrou na imagem. Nada foi ao ar
com defeito: o build falha antes de o compose trocar os containers, e o staging seguiu no ar
durante as três tentativas.

Três causas em cima da mesma mudança, todas no 0acf418: contexto do frontend movido para a
raiz; `.dockerignore` na raiz (sem ele o `node_modules` do host era copiado por cima do da
imagem e o `tsc` sumia); e o `tsconfig.node.json` listando o preset, com `rootDir` no
monorepo e `outDir` em `node_modules/.tmp` para não largar um `.d.ts` solto em
`packages/shared`. O preset também perdeu o `import type { Config } from 'tailwindcss'`,
que não resolve onde o arquivo mora.

**Lição para os próximos planos da fase:** o verify de build do frontend é `pnpm build`
(ou `docker build`), não `tsc --noEmit`.

## Deploy

`./scripts/deploy-staging.sh` concluído em 2026-12-18. Backend, frontend e site de pé;
`https://sgs.jessicaseixasmakeup.com.br` responde 200 e o site responde 200 em
`127.0.0.1:8091`. O aviso do APK no fim do deploy é anterior a esta fase (falta rodar o
workflow android.yml).

## Endereço (decisão da usuária, 2026-12-18)

`gestorbeauty.jessicaseixasmakeup.com.br` passa a servir **o site**;
`sgs.jessicaseixasmakeup.com.br` segue servindo **o sistema**. Os dois já tinham DNS e
certificado e até aqui serviam a mesma coisa — a separação site/app começa agora, em vez
de esperar o domínio próprio do 15-12. Nenhum código do repo apontava para o host
trocado (conferido antes da mudança).

O vhost está versionado em `infra/nginx/gestorbeauty-site.conf`, idêntico ao que está no
ar. `/graphql`, `/public/`, `/health` e o APK continuam atendidos pelo backend nesse host —
`/public/` é o que o formulário do 15-03 vai usar.

**Quem entrava no sistema por `gestorbeauty.*` agora cai no site** e precisa usar `sgs.*`.
O `X-Robots-Tag: noindex, nofollow` do host continua valendo, de propósito: é staging. Ele
sai no domínio definitivo (15-02 e 15-12), senão um site institucional não indexa.

## Pendências para o orquestrador

A landing antiga (`apps/frontend/src/features/landing/`) continua no ar na rota `/` do
sistema — a troca é o 15-12. O link "Entrar" do site ainda aponta para a âncora `#entrar`
do material aprovado; mandá-lo para `sgs.*` entra no plano de ajustes.
