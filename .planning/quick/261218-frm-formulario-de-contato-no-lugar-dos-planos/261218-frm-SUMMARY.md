---
quick: 261218-frm
data: 2026-12-18
---

# 261218-frm — formulário de contato no lugar dos planos

A seção de planos saiu da home do site institucional e no lugar entrou um formulário
que captura o interessado: **nome, telefone (WhatsApp), e-mail e segmento**. O lead
grava no backend do Gestor Beauty — escolha do usuário entre quatro destinos
possíveis (wa.me, backend, serviço externo, ou só o formulário sem envio).

## O que mudou

| Camada | Arquivo | O quê |
|---|---|---|
| Banco | `prisma/migrations/20261218220000_site_lead/` | tabela `site_lead`, de plataforma, sem RLS |
| Banco | `prisma/schema.prisma` | modelo `SiteLead` |
| Backend | `src/site-leads/site-lead.service.ts` | validação, honeypot, normalização do telefone e do e-mail |
| Backend | `src/site-leads/site-lead.controller.ts` | `POST /public/site-leads`, `@Public()`, 5/min por IP |
| Backend | `src/site-leads/site-lead.module.ts` + `src/app.module.ts` | registro |
| Site | `src/sections/Contato.tsx` | o formulário, com erro por campo e confirmação |
| Site | `src/pages/HomePage.tsx` | `Planos` sai, `Contato` entra |
| Site | `SiteHeader.tsx`, `SiteFooter.tsx` | `#planos` deixou de existir; os dois links agora vão para `#comecar` |
| Site | `vite.config.ts` | proxy de `/public` no dev, o que o nginx já faz em produção |

## Decisões

**Tabela de plataforma, sem RLS.** Quem preenche o formulário ainda não é salão: não
tem organização, não tem usuário, não tem módulo. Não há o que a política de RLS
filtrasse. Mesmo caminho de `platform_log` e `users`, com o mesmo comentário no topo
da migration explicando o porquê. `REVOKE UPDATE, DELETE` para `sgs_app`: o endpoint
público só insere.

**Endpoint novo, e não o `/public/leads/:org/:token` que já existia.** Aquele é o
formulário que *um salão* publica para as clientes dele — preso a `organizationId`,
a um token e ao módulo Comercial. O lead do site não tem nenhum dos três.

**Same-origin, sem CORS nem variável de ambiente.** O nginx do host do site já proxya
`/public/` para o backend (`infra/nginx/gestorbeauty-site.conf`), então o `fetch` é
relativo e nada da URL da API entra no build. O dev ganhou o mesmo proxy no Vite.

**`Planos` ficou no repositório, só saiu da home.** O usuário pediu para ocultar, não
para apagar. O componente segue lá, e com ele o preço de mentira — quando D-15.2 e
D-15.9 forem resolvidos, ele volta com preço de verdade sem precisar ser reescrito.

**O menu virou "Fale com a gente".** O item "Planos" e o "Planos e preços" do rodapé
apontavam para `#planos`, que deixou de existir: link de âncora morta não dá erro,
só não leva a lugar nenhum.

## Verificação

- `npx jest --config jest.config.ts` — **92 suítes, 1108 testes**, 0 falhas (14 deles novos, do `SiteLeadService`).
- `npx jest --config jest-integration.config.ts --runInBand site-leads` — **4 testes**: grava com `no-store`/`noindex`, recusa segmento fora da lista, honeypot não grava, 6º envio do mesmo IP no minuto responde 429 e outro IP não é afetado.
- `npx tsc --noEmit` no backend e no site — limpos.
- `npx vitest run` no site — **27 testes** (9 novos, do formulário: lista de segmentos, validação de cada campo, foco no primeiro erro, erro que some ao corrigir, corpo enviado, confirmação, mensagem de falha do backend, queda de rede).
- Navegador a 1440px e 390px: sem vazamento horizontal, honeypot fora da tela, campos de 52px, nenhum `id` duplicado, nenhum `R$` sobrando na home.
- `prisma migrate deploy` aplicou; `relrowsecurity` e `relforcerowsecurity` da `site_lead` vêm `f|f`, como esperado.

## Risco conhecido

Endpoint público que grava no banco é porta de spam. Seguram a porta o limite de
5 por minuto por IP e o honeypot. Se não bastar, o passo seguinte é captcha.

## O que não entrou

- **Tela para ler os leads.** Hoje o lead só sai por SQL (`SELECT * FROM site_lead`).
  Uma aba no painel de plataforma é o próximo passo natural.
- **Aviso por e-mail** quando um lead chega.
- **Preço e planos de verdade** (D-15.2 e D-15.9 seguem abertos na fase 15).
- **Os CTAs da página.** "Testar grátis" do topo, "Começar agora" e os botões dos
  slides continuam indo para `#teste`, o bloco escuro do fim. Agora que existe um
  formulário de verdade, é provável que devam apontar para ele — mas isso muda a
  conversão da página inteira e não foi pedido.
