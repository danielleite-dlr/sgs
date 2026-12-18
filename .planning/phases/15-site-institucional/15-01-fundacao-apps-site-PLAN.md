# 15-01 — Fundação: `apps/site` no ar com o conteúdo aprovado

**Pedido da usuária (2026-12-18):** "faca conforme está o projeto os ajustes fazemos depois"
— converter o material de `referencia/gestor-beauty-site/` com fidelidade, nos padrões do
projeto (Tailwind + tokens, um componente por seção). Nenhuma correção de copy agora: os
ajustes de conteúdo (R-1 a R-7 do 15-PLAN) ficam para um plano posterior.

## Tarefas

1. Preset de marca compartilhado: a paleta sai do `tailwind.config.ts` do frontend para
   `packages/shared/tailwind-preset.ts`; frontend e site passam a consumi-lo.
   verify: `npx vitest run src/styles` em `apps/frontend`
   verify: `npx vite build` em `apps/frontend` e as cores da marca no CSS gerado
2. Scaffold de `apps/site`: Vite + React 19 + react-router + Tailwind + vitest, tokens
   próprios do site (`gb-*`, Sora/DM Sans, cantos e sombra do material).
   verify: `npx tsc --noEmit -p tsconfig.json` em `apps/site`
3. Conversão da home: 12 seções, 7 telas de exemplo do sistema, kit de marca e fotos.
   verify: `npx vitest run` em `apps/site`
   verify: `npx vite build` em `apps/site`
4. Infra: Dockerfile (contexto na raiz, por causa do preset), nginx com `$uri.html` antes
   do fallback (preparando o pré-render do 15-02) e serviço `site` no compose de staging.
   verify: `docker build` e `curl` na home do container

## Fora de escopo

- Correções de conteúdo (cadeira/bancada, "relatórios completos", copy de autoatendimento,
  preços e planos por assento): plano próprio, depois.
- Pré-render, head por rota, sitemap: 15-02.
- Formulário e captura de lead: 15-03.
- Remoção da landing de `apps/frontend` e troca de domínio: 15-12.
