# Fase 15 — Site institucional do Gestor Beauty

**Status:** proposta (aguardando aprovação)
**Data:** 2026-12-18
**Pedido:** página de vendas (home/institucional) para o Gestor Beauty, no espírito do
site da Trinks: home que vende, uma página por tipo de negócio, planos e captação de
quem chega pelo Google.

## Situação antes

O que já existe e vai ser aproveitado:

| Peça | Onde | Estado |
|---|---|---|
| Landing de página única | `apps/frontend/src/features/landing/` | 12 seções em React + Tailwind, ARIA, 13 testes vitest + `apps/e2e/tests/landing.spec.ts` (quick-261130-wyl) |
| Rota `/` com desvio por perfil | `apps/frontend/src/features/landing/RootRoute.tsx` | visitante vê a landing; logado, app Android (UA `GestorBeautyApp`) e PWA vão ao sistema |
| Canal público com throttle | `apps/backend/src/commercial/public-lead.controller.ts` + `public-lead.service.ts` | `POST /public/leads/:orgId/:token`, 5 req/min, `@Public()`, grava lead no CRM Comercial |
| CRM Comercial | fase 9 (`/comercial`) | leads, pipeline, lembretes, relatórios — o destino natural de quem pedir contato pelo site |
| Provisionamento de cliente | `adminCreateClient` (admin.graphql) | cria organização + usuário dono ADMIN + grupo de módulos |
| Módulos por grupo de empresa | fase 13 | é a espinha dorsal do que cada "plano" entrega |
| Marca | `apps/frontend/src/assets/marca/` + tokens do `tailwind.config.ts` | logo horizontal, símbolo, paleta primary/neutral, Inter + Source Serif 4 |
| Distribuição do app | `/download/gestor-beauty.apk` no nginx de staging | APK publicado a cada deploy |

O que falta e é o motivo desta fase:

1. **Uma página só, com âncoras.** Não há página por segmento, por recurso, planos, sobre
   nem contato. Uma URL só compete por uma intenção de busca só.
2. **SEO inexistente.** O frontend é SPA Vite sem SSR: o robô recebe `<div id="root">`
   vazio, um `<title>` global e nenhum Open Graph — link colado no WhatsApp não tem prévia.
3. **Zero conversão.** Todo CTA da landing aponta para `#comecar`, uma âncora sem
   formulário. Ninguém que visita vira registro.
4. **Conteúdo provisório.** Os 8 depoimentos são exemplos ("Nome da cliente",
   "Estrutura provisória"), como o SUMMARY da quick-261130-wyl já avisa.
5. **Marca pendurada no domínio errado.** Tudo mora em `sgs.jessicaseixasmakeup.com.br`.

## Decisões tomadas com a usuária (2026-12-18)

- **D-15.1 — CTA "Teste grátis" abre formulário e gera lead no Comercial do próprio SGS.**
  Nada de cadastro automático de organização por enquanto: provisionar sozinho exigiria
  signup público, grupo "trial", expiração e antiabuso — fase à parte, se um dia valer.
- **D-15.2 — Planos sem preço público.** A página de planos descreve o que cada grupo de
  módulos (fase 13) entrega, com CTA de contato. A tabela de preços entra quando houver
  cobrança (flag `assinatura` segue `false`).
- **D-15.3 — Site multi-página**, uma URL por intenção de busca, reaproveitando as seções
  da landing atual.
- **D-15.9 — Planos = grupos de módulos, não número de profissionais.** Três planos
  nomeados sobre o que a fase 13 já controla (Essencial / Completo / Noivas), sem limite de
  assentos: o produto não conta profissional nem cobra por ela, e vender por headcount
  exigiria contagem de membros ativos, bloqueio de convite e regra de cobrança.
- **D-15.4 — Domínio próprio, app em subdomínio.** Site no apex (ex.: `gestorbeauty.com.br`),
  sistema em `app.gestorbeauty.com.br`. O domínio exato e o registro ficam com a usuária.

## Decisões técnicas propostas

- **D-15.5 — O site vira `apps/site`, uma aplicação Vite própria.** Não é multi-entry
  dentro de `apps/frontend`. Motivos: o visitante não deve baixar Apollo, recharts, i18n,
  zustand e o service worker do PWA só para ler uma página de vendas; o pré-render fica
  trivial sem contexto de autenticação; e um erro no site nunca derruba o sistema. Os
  tokens de marca saem do `tailwind.config.ts` do frontend para um preset compartilhado
  (`packages/shared/tailwind-preset.ts`) usado pelos dois — uma cor muda num lugar só.
- **D-15.6 — SEO por pré-renderização no build (SSG caseiro).** Depois do `vite build`,
  um `scripts/prerender.mjs` roda as rotas por `react-dom/server` e grava um `.html` por
  rota. Todas as páginas são estáticas, sem consulta — não há por que trazer Next, Vike ou
  Puppeteer. O nginx passa a servir `$uri.html` antes do fallback de SPA.
- **D-15.7 — Endpoint próprio para o formulário do site.** `POST /public/site-leads`,
  reusando o `PublicLeadService`, com organização e token em variável de ambiente no
  servidor. O endpoint que existe hoje leva o token no caminho da URL; embutir esse token
  no bundle do site publicaria um segredo. Soma honeypot, consentimento LGPD versionado e
  campos de origem (UTM).
- **D-15.8 — Analytics sem cookie** (Plausible CE ou Umami, na mesma VPS). Sem banner de
  consentimento, sem dado pessoal saindo da infra, e mede o que importa: visita por
  página, origem e envio de formulário.

## Planos

### 15-01 — Fundação: `apps/site` no ar com o conteúdo de hoje — **CONCLUÍDO (2026-12-18)**
Criar `apps/site` (Vite + React 19 + react-router + Tailwind), extrair o preset de tokens
para `packages/shared/tailwind-preset.ts` (frontend passa a consumi-lo, sem mudança visual),
migrar as 12 seções de `features/landing/` e seus testes, montar o layout multi-página
(header com menu de verdade, rodapé com colunas, 404 do site), Dockerfile + bloco no
`docker-compose.staging.yml`.
- verify: `npx tsc --noEmit -p tsconfig.json` em `apps/site` e `apps/frontend`
- verify: `npx vitest run` em `apps/site` (testes migrados verdes)
- verify: `npx vitest run src/styles/__tests__/sem-cor-antiga.test.ts` em `apps/frontend` (preset não quebrou o guarda do design system)
- verify: container do site sobe e responde 200 em `/`

### 15-02 — SEO: pré-render, head por rota, sitemap
`<Head>` por rota (title, description, canonical, OG/Twitter), `scripts/prerender.mjs`
gerando um HTML por rota, `sitemap.xml` e `robots.txt` gerados do mesmo mapa de rotas,
JSON-LD (`Organization`, `SoftwareApplication`, `FAQPage`), `lang="pt-BR"`, nginx com
`try_files $uri $uri.html $uri/ /index.html`.
- verify: `grep` no `dist/` acha `<h1>` e a description certa dentro do HTML de cada rota
- verify: teste que compara a lista de rotas do router com as entradas do sitemap (rota nova sem sitemap quebra o build)
- verify: `curl -I` de uma rota devolve 200 sem redirecionar

### 15-03 — Conversão: formulário que vira lead no Comercial
Backend: `POST /public/site-leads` (org/token por env, throttle, honeypot, consentimento
versionado, UTM e página de origem no campo de observações do lead). Site: componente de
formulário reusável (nome, WhatsApp, e-mail, tipo de negócio, tamanho da equipe, cidade),
página `/teste-gratis`, página `/obrigado`, e troca de todos os `href="#comecar"` por
destinos reais.
- verify: `npx jest --config jest-integration.config.ts --runInBand <spec do site-leads>` em `apps/backend` (cria lead, respeita throttle, rejeita honeypot preenchido)
- verify: `npx vitest run` do formulário em `apps/site` (validação, estado de erro, sucesso)
- verify: e2e: envio no site → lead aparece em `/comercial/leads`

### 15-04 — Home que vende
Reescrever a home na ordem de uma página de vendas: promessa + prova acima da dobra,
dor por segmento, o sistema em 4 blocos (agenda, comanda/financeiro, contratos e aceite,
comercial), prova social real, diferenciais, passos de adoção, FAQ e CTA. Mock de produto
acima da dobra já existe (hero com a agenda) e é reaproveitado.
- verify: `npx vitest run` da home em `apps/site`
- verify: leitura da copy pela usuária antes do commit

### 15-05 — Uma página por tipo de negócio
`/solucoes/studio-de-noivas` (carro-chefe, com contrato + aceite + cronograma + equipe por
evento), `/solucoes/salao-de-beleza`, `/solucoes/barbearia`, `/solucoes/clinica-de-estetica`
(prontuário e anamnese, fase 14), `/solucoes/profissional-autonomo` — cada uma com dor,
fluxo, módulos, FAQ e CTA próprios, alinhada aos templates da diretriz de produto.
- verify: `npx vitest run` das páginas de segmento (título, CTA e FAQ únicos por página)
- verify: sitemap e menu listam as 5 rotas

### 15-06 — Uma página por recurso
`/recursos/agenda`, `/recursos/comanda-e-pagamentos`, `/recursos/financeiro`,
`/recursos/contratos-e-aceite-digital`, `/recursos/comercial`, `/recursos/aplicativo`
(Android, PWA do iPhone e extensão do WhatsApp). São as buscas de quem já sabe o que quer.
- verify: `npx vitest run` das páginas de recurso
- verify: nenhuma página fala de função que não existe (checagem contra `features.ts` e o catálogo de módulos)

### 15-07 — Planos
`/planos`: Essencial / Completo / Noivas (D-15.9), um por grupo de módulos da fase 13, com
tabela do que cada um inclui, sem preço (D-15.2), CTA de contato e FAQ comercial. Nenhuma
menção a limite de profissionais.
- verify: `npx vitest run` da página de planos
- verify: conferência linha a linha contra `adminModules`/`adminGroups` do staging

### 15-08 — Institucional e jurídico
`/sobre` (quem faz, de onde veio o produto — nasceu dentro de um studio de noivas real),
`/contato`, `/baixar-app` (APK + instruções do PWA no iPhone), `/termos-de-uso` e
`/politica-de-privacidade` (LGPD: dados coletados pelo formulário, base legal, retenção,
contato do encarregado).
- verify: links do rodapé e do formulário apontam para as páginas publicadas
- verify: revisão humana dos textos jurídicos antes de publicar

### 15-09 — Conteúdo real no lugar do provisório
Trocar os 8 depoimentos de exemplo por depoimentos reais com autorização por escrito,
fotos do studio, e números que a gente consiga sustentar.
**Regra:** nenhum número inventado — nada de "+44 mil negócios" por imitação. Se não dá
para provar, não entra.
- verify: `grep -r "Estrutura provisória\|Nome da cliente\|Cidade/UF" apps/site/src` não acha nada
- verify: autorização de cada depoimento arquivada

### 15-10 — Desempenho e acessibilidade
Imagens em AVIF/WebP com `srcset` e dimensões declaradas, fontes self-hosted com
`font-display: swap` (hoje vêm do Google Fonts), lazy nas imagens abaixo da dobra,
cabeçalhos de cache do nginx, auditoria axe e Lighthouse.
- verify: Lighthouse mobile ≥ 95 em Performance, SEO e Best Practices na home e em duas rotas internas
- verify: axe sem violação crítica nas rotas do sitemap
- verify: `prefers-reduced-motion` respeitado (já é o padrão das seções migradas)

### 15-11 — Medição
Analytics sem cookie na VPS, evento de clique em CTA e de envio de formulário, UTM
chegando junto do lead, painel com visita → formulário → lead.
- verify: envio de teste aparece no painel com a origem certa
- verify: nenhum script de terceiro carregando dado pessoal (conferido no DevTools)

### 15-12 — Domínio, corte e verificação humana
Registrar o domínio, DNS, certbot, nginx (apex → site, `app.` → sistema), redirect 301 de
`sgs.jessicaseixasmakeup.com.br` para o subdomínio do app, remover `features/landing/` do
`apps/frontend` (a rota `/` do app passa a levar visitante ao login), Search Console +
envio do sitemap, deploy e conferência da usuária em celular e computador.
- verify: `nginx -t` e recarga sem erro; HTTPS válido nos dois hosts
- verify: `curl` do apex devolve o HTML pré-renderizado da home; `curl` de `app.` devolve o SPA
- verify: login, agenda e comanda continuam funcionando no novo host
- verify: `npx playwright test` em `apps/e2e` (specs que usam a URL antiga atualizadas)

## Ordem e dependências

```
15-01 → 15-02 → 15-03 → (15-04, 15-05, 15-06, 15-07, 15-08 em paralelo) → 15-09 → 15-10 → 15-11 → 15-12
```

15-01 a 15-03 formam o mínimo publicável: site multi-página, indexável e captando lead.
Dá para subir no ar já aí, ainda no domínio atual, e seguir com o conteúdo.

## Fora de escopo

- **Blog.** SEO de cauda longa exige rotina de produção de conteúdo; só vale decidir
  depois que o site base estiver medindo visita.
- **Cadastro automático com organização de teste** (D-15.1). Entra como fase própria se o
  volume de lead justificar.
- **Cobrança, assinatura e tabela de preços** — flag `assinatura` continua `false`.
- **Academia/central de ajuda, área de parceiros, programa de indicação** (a Trinks tem;
  nós não temos conteúdo para isso ainda).
- **Internacionalização.** Site só em pt-BR.
- **Redesenho da marca.** Usa logo, paleta e tipografia que já existem.

## Riscos

| Risco | Como tratamos |
|---|---|
| Token do formulário público exposto no bundle | D-15.7: endpoint próprio com segredo só no servidor, honeypot e throttle |
| Preset Tailwind compartilhado alterar o visual do sistema sem querer | 15-01 roda o guarda `sem-cor-antiga.test.ts` e o diff do preset tem que ser byte a byte igual aos tokens de hoje |
| Mudança de domínio derrubar sessão, PWA ou app Android | 15-12 testa login, PWA e APK no host novo antes de cortar o DNS; redirect 301 mantém link antigo vivo |
| Página prometer função que não existe | 15-06 confere cada afirmação contra `features.ts` e o catálogo de módulos |
| Lead do site cair numa organização sem ninguém olhando | 15-03 define a organização de destino e o responsável padrão no Comercial |

## Referência recebida (2026-12-18)

`referencia/gestor-beauty-site/` — home longa em HTML com estilo inline (130 KB), 7 fotos,
kit de marca com 12 SVGs e um `CLAUDE.md` descritivo. Os logos batem md5 com os de
`apps/frontend/src/assets/marca/`: é o kit oficial, mais completo que os 2 arquivos do repo.

**Aproveitável como está:** estrutura e ordem das seções, copy em pt-BR direta (hero,
"O atendimento é bom. A gestão é que cansa.", 4 segmentos, 3 passos, "Nossa história"),
paleta (quase toda já é token), mocks de tela do sistema em HTML e o kit de marca.

**Divergências a resolver na conversão:**

| # | O que a referência faz | Por que muda | Plano |
|---|---|---|---|
| R-1 | Tabela com `R$ [preço]/mês` | D-15.2: planos sem preço | 15-07 |
| R-2 | Planos por nº de profissionais ("1", "até [N]", "ilimitadas") | Resolvido por D-15.9: viram Essencial / Completo / Noivas, por grupo de módulos | 15-07 |
| R-3 | "[X] dias grátis", "Começar agora" | D-15.1: formulário + contato humano, não autoatendimento | 15-03, 15-04 |
| R-4 | "veja a ocupação de cada cadeira" | Bancadas/cadeiras estão no 999.7 — não existe | 15-04 |
| R-5 | "Relatórios completos" | Flags `relatorios` e `financeiroRelatorios` em `false` | 15-06, 15-07 |
| R-6 | "Estoque" | Existe (`catalog/products/stock.ts`, com movimentação e alerta de mínimo) — confirmar baixa automática na comanda | 15-06 |
| R-7 | Fotos geradas por IA, inclusive a da equipe | "Nossa história" fala de um studio real; foto sintética contradiz a própria seção | 15-09 |
| R-8 | 3x `style=&quot;` escapado | Bug: os pontos de status "Agendado" não renderizam | 15-01 |
| R-9 | `role="tab"` sem `aria-controls`, slides sem `role="tabpanel"`, sem setas do teclado | A landing atual do repo já resolve isso; reaproveitar | 15-01 |
| R-10 | Sora + DM Sans (sistema usa Inter) | Tipografia própria do site é aceitável; o preset compartilhado cobre cor, não fonte | 15-01 |
| R-11 | `CLAUDE.md` dentro do repo | Vira instrução de projeto em qualquer sessão aberta na pasta | renomear para `README-referencia.md` |
| R-12 | Os 6 cards do funil estão com a borda vermelha de "conversa parada", inclusive os de 3 e 5 dias | O texto ao lado diz que só os parados ficam vermelhos | plano de ajustes |

**Tokens que faltam no preset** (o resto já existe): neutros arroxeados `#4A3D60`,
`#6B6280`, `#EEE8F5`, `#FAF7FD` e o roxo vivo `#A855F7`. Já são token: `#250B42`
(`primary-900`), `#7E22CE` (`primary`), `#D8B4FE` (`primary-300`), `#F3E8FF` (`primary-100`).

**Placeholders entre colchetes a preencher:** dias de teste (3x `[X]`), preço (3x),
nº de profissionais (`[N]`), WhatsApp, e-mail, horário de atendimento, razão social, CNPJ,
regra de cancelamento/fidelidade, depoimentos reais.

**Escopo que a referência cobre:** a home (15-04). As páginas de segmento, recurso, planos
e institucional (15-05 a 15-08) herdam a linguagem visual, mas o texto ainda será escrito.

## Perguntas em aberto para a usuária

1. Quantos dias de teste grátis, e se a equipe consegue atender esse volume na mão.
2. Qual domínio registrar (`gestorbeauty.com.br` está livre?) e quem é o titular.
3. Qual organização do SGS recebe os leads do site e quem é a responsável por atender.
4. Quais clientes topam dar depoimento com nome, foto e cidade (15-09), e quais fotos reais
   do studio podemos usar no lugar das geradas por IA.
5. WhatsApp comercial, e-mail e horário de atendimento, para o rodapé.
6. CNPJ, razão social e e-mail do encarregado de dados, para os textos jurídicos (15-08).
