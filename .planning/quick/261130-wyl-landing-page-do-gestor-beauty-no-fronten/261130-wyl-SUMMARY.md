---
phase: quick-261130-wyl
plan: 01
subsystem: frontend
tags: [landing, react, tailwind, router, nginx, pwa]
requires: []
provides:
  - Feature `apps/frontend/src/features/landing/` (landing do Gestor Beauty em React + Tailwind)
  - Rota '/' decide entre landing (visitante) e HOME_PATH (logado, app Android, PWA)
affects:
  - apps/frontend/src/router.tsx
  - infra/nginx/sgs-staging.conf
tech-stack:
  added: []
  patterns:
    - "React.lazy só para a landing (chunk separado)"
    - "Abas ARIA sem Radix, carrossel com scrollBy, FAQ com details nativo"
key-files:
  created:
    - apps/frontend/src/features/landing/pages/LandingPage.tsx
    - apps/frontend/src/features/landing/components/*.tsx
    - apps/frontend/src/features/landing/RootRoute.tsx
    - apps/frontend/src/features/landing/is-app-shell.ts
    - apps/frontend/src/features/landing/__tests__/landing-page.test.tsx
    - apps/frontend/src/features/landing/__tests__/root-route.test.tsx
    - apps/e2e/tests/landing.spec.ts
  modified:
    - apps/frontend/src/router.tsx
    - infra/nginx/sgs-staging.conf
decisions:
  - "Landing em React.lazy: visitante é o único que a vê, não pesa o bundle de quem usa o sistema"
  - "Links 'Já sou cliente' vão direto para /login (evita o salto pelo ProtectedRoute)"
  - "Abas implementadas à mão (sem @radix-ui/react-tabs) para manter a marcação do aprovado"
  - "Faixa 'Novo: desconto no agendamento' do HTML aprovado foi mantida (fica no LandingHeader)"
metrics:
  tasks: 3
  completed: 2026-11-30
---

# Phase quick-261130-wyl Plan 01: Landing do Gestor Beauty no frontend Summary

Landing aprovada (HTML estático) virou feature React + Tailwind servida na rota '/' só para visitantes; logado, app Android (UA `GestorBeautyApp`) e PWA standalone seguem direto ao sistema, e o bloco provisório do nginx saiu do repo.

## O que foi feito

1. **Landing em React** (`features/landing/`): um componente por seção (header com faixa de novidade e menu mobile, hero com mock da agenda, segmentos, soluções, noivas com mock da comanda, faixa plum de números, 8 depoimentos de exemplo com aviso "Estrutura provisória.", abas de diferenciais, passos, FAQ, CTA final, rodapé e botão flutuante). Só tokens do `tailwind.config.ts`; sem dark mode; fontes já carregadas pelo `index.html`; logo pelo SVG de `assets/marca`.
2. **Interações acessíveis**: abas com `role=tablist/tab/tabpanel`, setas/Home/End e `tabIndex` roving; carrossel por `scrollBy` respeitando `prefers-reduced-motion`; FAQ com `<details>`; menu com `aria-expanded`; alvos de 44px e foco visível.
3. **Rota '/'** (`RootRoute`): autenticado, `isInstalledApp()` (UA `GestorBeautyApp`, `display-mode: standalone`, `navigator.standalone`) → `Navigate` para `HOME_PATH`; senão landing via `React.lazy` + `Suspense`.
4. **Testes**: vitest da landing (6) e da rota/`isInstalledApp` (7); spec E2E `landing.spec.ts` (visitante vê a landing e chega a /login; UA do app cai em /login).
5. **nginx**: removido o bloco `location = /` + `location @spa` (arquivo volta ao estado anterior ao commit b230a38).

## Commits

| Tarefa | Hash | Mensagem |
| ------ | ---- | -------- |
| 1 | e6581b7 | feat(landing): landing do Gestor Beauty em React + Tailwind (inclui o PLAN) |
| 2 | 419a9ea | feat(landing): rota / mostra a landing a visitantes; app e PWA seguem ao sistema |
| fix | d93160f | fix(landing): sombras fora da regra do design system |
| 3 | fbee8a6 | chore(infra): remove a landing provisória do nginx; '/' volta ao SPA |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Sombras arbitrárias reprovadas pelo teste de guarda do design system**
- **Found during:** gate completo (Tarefa 3)
- **Issue:** `src/styles/__tests__/sem-cor-antiga.test.ts` só permite `shadow-sm`/`shadow-none`; a aba selecionada (`shadow-[inset_3px_0_0_#7E22CE]`) e o botão flutuante (`shadow-[0_2px_8px...]`) usavam sombra arbitrária.
- **Fix:** a lombada da aba virou `before:` absoluto de 3px na cor primária; o botão flutuante usa `shadow-sm`.
- **Files modified:** `LandingDifferentials.tsx`, `LandingPage.tsx`

### Aditivos ao plano

- Criado `components/ui.tsx` (classes compartilhadas, `SectionHead`, `BulletList`, `LandingLogo`), fora da lista de arquivos do plano, para não repetir classes em 12 componentes.
- A faixa "Novo: desconto no agendamento..." (linhas 293-298 do HTML) não estava no mapa do plano, mas é parte da página aprovada; foi incluída no `LandingHeader`.
- Ícones dos segmentos usam equivalentes do lucide-react (Scissors, Wine, Home, FlaskConical, Eye, User), não os SVGs originais.

## Incidente de processo

Um `prettier --write .` rodado no diretório errado reformatou centenas de arquivos existentes do frontend no working tree (nunca commitados). Foram revertidos com `git checkout -- apps` antes de qualquer commit, preservando só as duas edições de sombra. Nenhum commit contém reformatação de arquivo existente.

## E2E

`apps/e2e` passou no typecheck. O spec `landing.spec.ts` NÃO foi executado localmente (a stack Docker/Playwright não foi subida neste worktree); fica para o CI. Não marcado como passado.

## Known Stubs

Os 8 depoimentos são exemplos intencionais ("Nome da cliente", "Cidade/UF", aviso "Estrutura provisória."), reproduzindo o HTML aprovado; precisam ser trocados por depoimentos reais antes de publicar.

## Pendências para o orquestrador

Push, deploy do frontend, `nginx -t` + reload (para o bloco provisório sair do ar) e remoção de `/var/www/gestorbeauty-landing`.
