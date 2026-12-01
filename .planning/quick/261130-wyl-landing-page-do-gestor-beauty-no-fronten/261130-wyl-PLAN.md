---
phase: quick-261130-wyl
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - apps/frontend/src/features/landing/pages/LandingPage.tsx
  - apps/frontend/src/features/landing/components/LandingHeader.tsx
  - apps/frontend/src/features/landing/components/LandingHero.tsx
  - apps/frontend/src/features/landing/components/LandingSegments.tsx
  - apps/frontend/src/features/landing/components/LandingSolutions.tsx
  - apps/frontend/src/features/landing/components/LandingBridal.tsx
  - apps/frontend/src/features/landing/components/LandingFacts.tsx
  - apps/frontend/src/features/landing/components/LandingTestimonials.tsx
  - apps/frontend/src/features/landing/components/LandingDifferentials.tsx
  - apps/frontend/src/features/landing/components/LandingSteps.tsx
  - apps/frontend/src/features/landing/components/LandingFaq.tsx
  - apps/frontend/src/features/landing/components/LandingFinalCta.tsx
  - apps/frontend/src/features/landing/components/LandingFooter.tsx
  - apps/frontend/src/features/landing/__tests__/landing-page.test.tsx
  - apps/frontend/src/features/landing/RootRoute.tsx
  - apps/frontend/src/features/landing/is-app-shell.ts
  - apps/frontend/src/features/landing/__tests__/root-route.test.tsx
  - apps/frontend/src/router.tsx
  - apps/e2e/tests/landing.spec.ts
  - infra/nginx/sgs-staging.conf
autonomous: true
requirements: [QUICK-261130-WYL]

must_haves:
  truths:
    - "Visitante sem login que abre '/' vê a landing do Gestor Beauty (h1 'Agenda, comanda e caixa do seu studio no mesmo lugar.')"
    - "Usuário autenticado que abre '/' vai direto para HOME_PATH"
    - "App Android (User-Agent contém 'GestorBeautyApp') e PWA instalado (display-mode standalone / navigator.standalone) abrem '/' e vão direto para o sistema"
    - "Os links 'Já sou cliente' levam para /login"
    - "Abas de Diferenciais trocam o painel por clique e por setas/Home/End; FAQ abre/fecha com <details>; carrossel de depoimentos rola com anterior/próximo"
    - "A seção de depoimentos mostra os 8 cartões de exemplo e o aviso 'Estrutura provisória.'"
    - "O nginx do staging não tem mais o bloco 'location = /' nem 'location @spa'; '/' volta para o SPA"
  artifacts:
    - path: "apps/frontend/src/features/landing/pages/LandingPage.tsx"
      provides: "Página da landing compondo as seções"
      exports: ["default"]
    - path: "apps/frontend/src/features/landing/RootRoute.tsx"
      provides: "Decisão da rota '/' (landing x HOME_PATH)"
      exports: ["RootRoute"]
    - path: "apps/frontend/src/features/landing/is-app-shell.ts"
      provides: "Detecção de app Android / PWA standalone"
      exports: ["isInstalledApp"]
    - path: "apps/e2e/tests/landing.spec.ts"
      provides: "E2E: '/' sem login mostra a landing e o link para o login"
  key_links:
    - from: "apps/frontend/src/router.tsx"
      to: "RootRoute"
      via: "rota path '/' element <RootRoute />"
      pattern: "path: '/',\\s*element: <RootRoute"
    - from: "apps/frontend/src/features/landing/RootRoute.tsx"
      to: "useAuthStore(selectIsAuthenticated)"
      via: "Navigate to HOME_PATH replace"
      pattern: "selectIsAuthenticated"
    - from: "apps/frontend/src/features/landing/RootRoute.tsx"
      to: "LandingPage"
      via: "React.lazy(() => import('./pages/LandingPage')) + Suspense"
      pattern: "lazy\\("
---

<objective>
Levar a landing do Gestor Beauty (hoje HTML estático aprovado em /root/gestor-beauty-landing/index.html, servida por um bloco provisório do nginx) para dentro do frontend do SGS como feature React + Tailwind, servida na rota "/" só para visitantes sem login. Autenticados, o app Android (Capacitor) e o PWA instalado seguem direto para o sistema. Por fim, remover o bloco provisório do nginx do repo.

Purpose: uma única origem para a landing (mesmo deploy, mesmos tokens do design system, testável), sem depender de arquivo estático solto em /var/www.
Output: feature `apps/frontend/src/features/landing/`, rota "/" nova, testes vitest + E2E, nginx limpo.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@/root/gestor-beauty-landing/index.html
@apps/frontend/src/router.tsx
@apps/frontend/src/config/features.ts
@apps/frontend/tailwind.config.ts
@apps/frontend/src/index.css
@apps/frontend/src/components/ProtectedRoute.tsx
@apps/frontend/src/features/auth/components/Logo.tsx
@apps/frontend/src/__tests__/router.test.tsx
@infra/nginx/sgs-staging.conf

<interfaces>
<!-- Extraído do código. Use direto, sem explorar. -->

apps/frontend/src/infrastructure/stores/auth.store.ts:
```ts
export const useAuthStore = create<AuthStore>()(persist(...));   // persist síncrono (localStorage)
export function selectIsAuthenticated(s): boolean { return !!s.accessToken && !!s.userId; }
```
Nos testes: `useAuthStore.setState({ accessToken: 'tok', userId: 'user-1', ... })` para logar;
`useAuthStore.setState({ accessToken: null, userId: null })` para deslogar (conferir o tipo do campo; se for `string | null`, use null).

apps/frontend/src/config/features.ts:
```ts
export const HOME_PATH: string;  // '/dashboard' (dashboard ligado)
```

apps/frontend/src/components/ProtectedRoute.tsx — sem login redireciona para '/login'
(`<Navigate to="/login" state={{ from: location }} replace />`). Por isso os links
"Já sou cliente" apontam DIRETO para `/login` (evita salto extra e o savePendingRoute de '/dashboard').

apps/frontend/src/features/auth/components/Logo.tsx:
```ts
import logoUrl from '@/assets/marca/logo-horizontal-principal.svg';
<img src={logoUrl} alt="Gestor Beauty" className="h-10 w-auto" />
```

apps/frontend/src/router.tsx hoje:
```ts
export const router = createBrowserRouter([
  { path: '/', element: <Navigate to={HOME_PATH} replace /> },
  { path: '/login', element: <LoginPage /> },
  ...
```
O router NÃO usa lazy hoje (imports estáticos). A landing é a exceção: só visitante a vê, então
vai em `React.lazy` para não pesar o bundle de quem usa o sistema (decisão do planejador).

apps/mobile/capacitor.config.ts: `android.appendUserAgent: 'GestorBeautyApp/1'`.
apps/frontend/public/manifest.webmanifest: `"start_url": "/"`, `"display": "standalone"`.

apps/frontend/index.html JÁ carrega Inter (400/500/600/700) e Source Serif 4 (600/700) do Google Fonts
— NÃO adicionar CDN/link de fonte novo. Usar as classes de fonte do tailwind.config.ts (conferir os
nomes em `theme.extend.fontFamily`, ex.: `font-serif` / `font-sans`).

Tokens (tailwind.config.ts): primary-50 #FAF5FF, primary-100 #F3E8FF, primary-300 #D8B4FE, primary-500/DEFAULT #7E22CE,
primary-600/700 #6B21A8, primary-900 #250B42, neutral-0..800 (neutral-50 fundo, neutral-200 borda,
neutral-600 texto 2, neutral-800 texto), success-700 #0B7A53, outflow-700 #B5481F,
status.{scheduled,confirmed,progress,done}. Raios 4/6/8px e sombra de cartão: conferir nomes em
tailwind.config.ts (borderRadius / boxShadow) e usar as classes existentes.
</interfaces>

Mapa da landing estática (linhas de /root/gestor-beauty-landing/index.html):
- 1-4: script que manda PWA standalone para /dashboard (vira lógica do RootRoute; não copiar)
- 12-296: CSS (variáveis em :root = tokens do app). Linha 47 `@media (prefers-color-scheme: dark)`: DESCARTAR (o app não tem dark mode ativo na landing).
- 300-332: header (logo, nav âncoras #para-quem #solucoes #noivas #diferenciais #perguntas, "Já sou cliente", botão primário, botão de menu mobile `aria-expanded`/`aria-controls="mobile-nav"` + nav mobile `hidden`)
- 334-387: hero (overline, h1, lead, 2 CTAs, lista de checks, figure com mock da agenda por profissional `.agenda` c/ colunas)
- 389-436: #para-quem (segmentos, grid 4→2→1)
- 438-471: #solucoes (grid de soluções)
- 473-503: #noivas (faixa bridal + figure de comanda com desconto)
- 505-516: facts (faixa plum escura primary-900, aria-labelledby="facts-h")
- 518-574: #depoimentos (dep-head com h2 + botões dep-prev/dep-next; aviso `.dep-note` "Estrutura provisória. ..."; track `tabindex=0 aria-label="Depoimentos"` com 8 `<article aria-label="Depoimento N de 8">`)
- 576-616: #diferenciais (tablist vertical/horizontal no mobile, 5 abas: Suporte, Implantação, Permissões, Segurança, No celular; painéis p-*)
- 618-630: três passos
- 632-661: #perguntas (5 `<details>`)
- 663-675: #comecar (CTA final, 2 botões)
- 677-711: footer
- 713: botão flutuante "Fale com a gente" → #comecar
- 715-766: script (menu, abas com setas/Home/End, carrossel scrollBy com prefers-reduced-motion)
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Feature landing em React + Tailwind (seções, interações acessíveis) com teste de render</name>
  <files>apps/frontend/src/features/landing/pages/LandingPage.tsx, apps/frontend/src/features/landing/components/*.tsx (LandingHeader, LandingHero, LandingSegments, LandingSolutions, LandingBridal, LandingFacts, LandingTestimonials, LandingDifferentials, LandingSteps, LandingFaq, LandingFinalCta, LandingFooter), apps/frontend/src/features/landing/__tests__/landing-page.test.tsx</files>
  <behavior>
    - Renderiza (dentro de MemoryRouter) o h1 "Agenda, comanda e caixa do seu studio no mesmo lugar." e os h2 principais: "Um sistema para cada jeito de atender beleza", "Do primeiro contato ao fechamento do caixa", "O cronograma da noiva e das madrinhas montado sozinho", "Quem já organizou o studio com o Gestor Beauty", "Mais do que um sistema", "Dúvidas antes de começar", "Deixe o caderno de lado e comece hoje".
    - Há pelo menos um link "Já sou cliente" com href "/login".
    - Depoimentos: 8 `article` com aria-label "Depoimento N de 8" e o texto "Estrutura provisória."; botões "Depoimento anterior" / "Próximo depoimento" existem (jsdom não tem scrollBy: no teste, stub `Element.prototype.scrollBy = vi.fn()` e verificar que o clique chama scrollBy).
    - Abas: role=tablist "Diferenciais" com 5 role=tab; "Suporte" aria-selected=true e seu tabpanel visível; clicar "Segurança" mostra o painel dele e esconde o de Suporte; ArrowRight a partir da aba focada seleciona a próxima e move o foco; End vai para "No celular"; Home volta para "Suporte"; só a aba ativa tem tabIndex 0.
    - FAQ: 5 elementos `details` com `summary`.
    - Menu mobile: botão "Abrir menu" com aria-expanded=false; clique → aria-expanded=true, label "Fechar menu" e nav mobile visível; clicar num link da nav fecha.
  </behavior>
  <action>
Criar `apps/frontend/src/features/landing/` traduzindo FIELMENTE o conteúdo/estrutura de /root/gestor-beauty-landing/index.html (textos copiados literalmente, inclusive os 8 depoimentos de exemplo com "Nome da cliente" / negócio / "Cidade/UF" e o aviso `.dep-note` de estrutura provisória — ler o arquivo por trechos usando o mapa de linhas do <context>). Sem emojis.

Estrutura:
- `pages/LandingPage.tsx`: `export default function LandingPage()` — wrapper `min-h-screen bg-neutral-50 text-neutral-800 font-sans`, um link "Pular para o conteúdo" (sr-only focável) opcional, `<LandingHeader/>`, `<main id="topo">` com as seções na ordem do HTML, `<LandingFooter/>` e o botão flutuante "Fale com a gente" (→ #comecar). Export default para o React.lazy da Task 2.
- Um componente por seção em `components/`. Conteúdo repetitivo (segmentos, soluções, depoimentos, abas, FAQ, passos) em arrays `const` no próprio arquivo e `.map`.
- CSS → Tailwind usando SÓ tokens existentes (ver <interfaces>): `--bg`→neutral-50, `--surface`→white/neutral-0, `--tint`→primary-50, `--border`→neutral-200, `--ink`→neutral-800, `--ink-2`→neutral-600, `--muted`→neutral-500, `--brand`→primary, `--plum`→primary-900 (faixa facts/final), `--plum-ink`→primary-100, `--plum-muted`→primary-300, status das colunas da agenda → `status.*`. Container `max-w-[1160px] mx-auto px-4 md:px-8` com safe-area (`pl-[max(1rem,env(safe-area-inset-left))]` etc. só onde o HTML usa). Breakpoints do HTML aproximados aos do Tailwind (sm/md/lg). Classes arbitrárias só quando não houver token. Descartar o bloco dark mode (linha 47). Respeitar reduced motion com `motion-reduce:` e `scroll-smooth` só via classe no wrapper (NÃO mexer em index.css global).
- Logo: `import logoUrl from '@/assets/marca/logo-horizontal-principal.svg'` + `<img alt="Gestor Beauty">` dentro de `<a href="#topo" aria-label="Gestor Beauty, início">` (header e footer) — não colar o SVG inline do HTML.
- Links "Já sou cliente" (header desktop, nav mobile, footer): `<Link to="/login">` do react-router-dom (o HTML usa /dashboard; trocamos para /login para evitar salto pelo ProtectedRoute). Âncoras internas (#para-quem etc.) ficam `<a href="#...">`. CTAs "Começar teste grátis"/"Falar com a equipe" mantêm `href="#comecar"` como no aprovado.
- Ícones: usar os SVGs do HTML (paths simples) como JSX com `aria-hidden="true"` ou o equivalente do `lucide-react` (Check, ChevronLeft, ChevronRight, Menu, X) — preferir lucide quando equivalente.
- Interações (substituem o script 715-766):
  - Header: `useState(open)`; botão `aria-expanded`, `aria-controls="mobile-nav"`, `aria-label` alterna "Abrir menu"/"Fechar menu"; `<nav id="mobile-nav" aria-label="Principal (celular)" hidden={!open}>`; clique em link fecha. Nav desktop `hidden lg:flex`.
  - Abas (LandingDifferentials): `useState(index)` + `useRef<(HTMLButtonElement|null)[]>`; `role="tablist" aria-label="Diferenciais" aria-orientation` (vertical no desktop é visual; manter as setas das 4 direções como no script); cada `role="tab" id="tab-x" aria-controls="p-x" aria-selected tabIndex={ativo?0:-1}`; onKeyDown ArrowRight/ArrowDown próximo, ArrowLeft/ArrowUp anterior (circular), Home/End, `preventDefault` e foco no novo. Painéis `role="tabpanel" id="p-x" aria-labelledby="tab-x" hidden={!ativo}`. NÃO usar @radix-ui/react-tabs aqui para manter a marcação idêntica e o teste determinístico (decisão do planejador; Radix também serviria).
  - Carrossel (LandingTestimonials): track `ref`, `tabIndex={0}`, `aria-label="Depoimentos"`, `flex overflow-x-auto snap-x snap-mandatory` com cartões `snap-start shrink-0 basis-[86%] md:basis-[calc((100%-16px)/2)] lg:basis-[calc((100%-32px)/3)] gap-4`; função `step(dir)` igual ao script (largura do primeiro card + 16, `behavior` 'auto' se `matchMedia('(prefers-reduced-motion: reduce)').matches`, guardando `typeof window.matchMedia === 'function'`); botões e ArrowLeft/ArrowRight no track.
  - FAQ: `<details>`/`<summary>` nativos (5 itens), summary com `min-h-11` e foco visível.
- WCAG 2.1 AA (obrigatório): todo alvo de toque/clique `min-h-11 min-w-11` (44px), `focus-visible:ring-2 ring-primary ring-offset-2` em links/botões, contraste dos textos sobre primary-900 com primary-100/primary-300 (já aprovados), hierarquia de headings igual à do HTML (um h1), `figure` com aria-label como no HTML.
- Teste `__tests__/landing-page.test.tsx` (vitest + @testing-library/react + user-event, `render(<MemoryRouter><LandingPage/></MemoryRouter>)`) cobrindo o <behavior>. Importar `@/infrastructure/i18n` só se algum componente usar i18n (não deve: textos fixos em PT-BR como no aprovado). NUNCA importar tailwind.config.ts em src/teste.
- Formatar SÓ os arquivos novos: `corepack pnpm --filter @sgs/frontend exec prettier --write --single-quote --print-width 100 src/features/landing`. Não reformatar arquivos existentes.
  </action>
  <verify>
    <automated>cd /root/sgs && corepack pnpm --filter @sgs/frontend exec vitest run src/features/landing && corepack pnpm --filter @sgs/frontend typecheck && corepack pnpm --filter @sgs/frontend lint</automated>
  </verify>
  <done>Landing renderiza todas as seções com o conteúdo do HTML aprovado (8 depoimentos + aviso provisório), abas/FAQ/carrossel/menu funcionam e passam no teste; typecheck e lint verdes. Commit: `feat(landing): landing do Gestor Beauty em React + Tailwind`.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Rota '/' decide entre landing e sistema (auth, app Android, PWA) + testes vitest e E2E</name>
  <files>apps/frontend/src/features/landing/is-app-shell.ts, apps/frontend/src/features/landing/RootRoute.tsx, apps/frontend/src/features/landing/__tests__/root-route.test.tsx, apps/frontend/src/router.tsx, apps/e2e/tests/landing.spec.ts</files>
  <behavior>
    - Sem login, UA comum, sem standalone: '/' renderiza a landing (findByRole heading level 1 com o título).
    - Autenticado (useAuthStore.setState com accessToken+userId): '/' navega para HOME_PATH (landing não aparece).
    - UA contendo 'GestorBeautyApp/1' sem login: navega para HOME_PATH (o ProtectedRoute leva ao /login, comportamento atual do app).
    - matchMedia('(display-mode: standalone)').matches=true sem login: navega para HOME_PATH.
    - navigator.standalone=true (iOS) sem login: navega para HOME_PATH.
    - isInstalledApp() não quebra quando window.matchMedia não existe.
  </behavior>
  <action>
1. `is-app-shell.ts`: `export function isInstalledApp(): boolean` — `typeof navigator !== 'undefined' && /GestorBeautyApp/i.test(navigator.userAgent)` OU `typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches` OU `(navigator as Navigator & { standalone?: boolean }).standalone === true`; envolver em try/catch retornando false. Comentário curto: o app Android anexa 'GestorBeautyApp/1' ao UA (apps/mobile/capacitor.config.ts) e o PWA abre em start_url '/'.
2. `RootRoute.tsx`: `const LandingPage = lazy(() => import('./pages/LandingPage'));` `export function RootRoute()` — `const isAuth = useAuthStore(selectIsAuthenticated);` se `isAuth || isInstalledApp()` → `<Navigate to={HOME_PATH} replace />`; senão `<Suspense fallback={null}><LandingPage /></Suspense>`. (React.lazy por decisão do planejador: o router hoje não usa lazy, mas a landing só serve a visitante e não deve entrar no chunk principal.)
3. `router.tsx`: trocar SÓ o elemento da rota `'/'` para `<RootRoute />` e adicionar o import `import { RootRoute } from '@/features/landing/RootRoute';`. Atualizar o comentário de "Route structure" com a linha `/  — Landing para visitante; logado/app/PWA → HOME_PATH`. `Navigate`/`HOME_PATH` continuam usados no bloco `!FEATURES.dashboard` — não remover imports ainda usados. Não reformatar o arquivo com prettier (edição pontual).
4. `__tests__/root-route.test.tsx`: copiar o padrão de mocks de `src/__tests__/router.test.tsx` (vi.mock do apollo client e de auth.api) e usar `createMemoryRouter(appRouter.routes, { initialEntries: ['/'] })` com `MockedProvider`; para checar redirecionamento usar `await waitFor(() => expect(r.state.location.pathname).not.toBe('/'))` e `queryByRole('heading', { level: 1, name: /Agenda, comanda e caixa/ })` nulo. Simular UA com `vi.spyOn(navigator, 'userAgent', 'get')`, standalone com `window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener() {}, removeEventListener() {} })` e `Object.defineProperty(navigator, 'standalone', { value: true, configurable: true })`; restaurar tudo em afterEach (`vi.restoreAllMocks()`, apagar `standalone`, resetar auth store com setState para null). Teste unitário extra de `isInstalledApp` (incluindo matchMedia ausente). `r.dispose()` + unmount em finally como no router.test.
5. Garantir que o `src/__tests__/router.test.tsx` existente continua passando (ele loga antes; nenhuma asserção sobre '/' — conferir).
6. E2E `apps/e2e/tests/landing.spec.ts` (padrão de smoke.spec.ts, `import { expect, test } from '@playwright/test'`): contexto sem storageState/login → `page.goto('/')` → `expect(page).toHaveURL(/\/$/)`, heading level 1 "Agenda, comanda e caixa do seu studio no mesmo lugar." visível, link "Já sou cliente" com `href` '/login' (usar `.first()`; no viewport desktop ele está visível no header); clicar → `toHaveURL(/\/login/)`. Segundo teste opcional: `test.use({ userAgent: '... GestorBeautyApp/1' })` → goto('/') termina em /login. Conferido no planejamento: nenhum E2E existente assume '/' → /login sem sessão (desconto-agendamento.spec.ts faz goto('/') JÁ logado → continua indo para HOME_PATH; support/ui.ts e pwa-instalavel usam goto('/login')). Reconferir com `grep -rn "goto('/')" apps/e2e/tests apps/e2e/support` e ajustar se aparecer caso novo.
7. Prettier só nos arquivos novos (`--single-quote --print-width 100`), incluindo o spec E2E.
  </action>
  <verify>
    <automated>cd /root/sgs && corepack pnpm --filter @sgs/frontend exec vitest run src/features/landing src/__tests__/router.test.tsx && corepack pnpm --filter @sgs/frontend typecheck && corepack pnpm --filter @sgs/frontend lint && corepack pnpm --filter @sgs/e2e typecheck</automated>
  </verify>
  <done>'/' mostra a landing para visitante e redireciona para HOME_PATH para logado, app Android e PWA; testes vitest verdes; spec E2E compila (typecheck do @sgs/e2e). Rodar o E2E `corepack pnpm --filter @sgs/e2e exec playwright test tests/landing.spec.ts` se a stack local subir; se o ambiente E2E não estiver disponível, registrar no SUMMARY que fica para o CI. Commit: `feat(landing): rota / mostra a landing a visitantes; app e PWA seguem ao sistema`.</done>
</task>

<task type="auto">
  <name>Task 3: Remover o bloco provisório do nginx e rodar o gate completo do frontend</name>
  <files>infra/nginx/sgs-staging.conf</files>
  <action>
1. Em `infra/nginx/sgs-staging.conf` apagar inteiro o bloco adicionado em b230a38: do comentário `# ─── Landing page (provisória) ───...` até o fim de `location @spa { ... }` (inclusive), deixando `# ─── Frontend (SPA) ───` + `location / { proxy_pass http://127.0.0.1:8090; ... }` intacto. Conferir com `git diff b230a38^ -- infra/nginx/sgs-staging.conf` que o arquivo volta ao estado anterior ao b230a38 (diff vazio, salvo se algo mais mudou depois — nesse caso só o bloco sai). NÃO rodar `nginx -t`, reload nem deploy, e não apagar /var/www/gestorbeauty-landing: isso fica com o orquestrador.
2. Gate completo antes do commit (frontend; backend e graphql-codegen não são afetados — nenhuma query nova):
   - `corepack pnpm --filter @sgs/frontend lint`
   - `corepack pnpm --filter @sgs/frontend typecheck`
   - `corepack pnpm --filter @sgs/frontend test` (vitest inteiro)
   - `corepack pnpm --filter @sgs/frontend build` (confirma o chunk separado da landing no output do vite: deve aparecer um `LandingPage-*.js`)
   - `corepack pnpm --filter @sgs/e2e typecheck`
   Se algo falhar por causa desta mudança, corrigir; falhas pré-existentes não relacionadas: registrar no SUMMARY com a evidência (rodar o mesmo comando em `git stash` não é necessário — basta mostrar que o arquivo que falha não foi tocado).
3. Commit: `chore(infra): remove a landing provisória do nginx; '/' volta ao SPA`.
  </action>
  <verify>
    <automated>cd /root/sgs && ! grep -nE "location = /|location @spa|gestorbeauty-landing" infra/nginx/sgs-staging.conf && grep -n "location / {" infra/nginx/sgs-staging.conf && corepack pnpm --filter @sgs/frontend lint && corepack pnpm --filter @sgs/frontend typecheck && corepack pnpm --filter @sgs/frontend test && corepack pnpm --filter @sgs/frontend build</automated>
  </verify>
  <done>nginx do repo sem `location = /` nem `location @spa`; gate (lint, typecheck, vitest, build) verde; build mostra chunk próprio da landing; 3 commits na master (sem push/deploy, que ficam com o orquestrador).</done>
</task>

</tasks>

<verification>
- `corepack pnpm --filter @sgs/frontend test` verde, incluindo landing-page.test.tsx e root-route.test.tsx.
- `corepack pnpm --filter @sgs/frontend lint && corepack pnpm --filter @sgs/frontend typecheck && corepack pnpm --filter @sgs/frontend build` verdes.
- `grep -c "location = /" infra/nginx/sgs-staging.conf` → 0.
- `git diff --stat HEAD~3` só toca apps/frontend/src/features/landing/**, apps/frontend/src/router.tsx, apps/e2e/tests/landing.spec.ts e infra/nginx/sgs-staging.conf.
</verification>

<success_criteria>
- Visitante em '/' vê a landing com o mesmo conteúdo da versão estática aprovada (incluindo 8 depoimentos de exemplo e o aviso de estrutura provisória), usando tokens do app e as fontes já carregadas.
- Logado, app Android (UA GestorBeautyApp) e PWA standalone vão para HOME_PATH.
- Abas, FAQ, carrossel e menu mobile acessíveis (teclado, aria, alvos ≥ 44px).
- Landing em chunk lazy separado.
- Bloco provisório do nginx removido do repo; reload/deploy ficam para o orquestrador.
</success_criteria>

<output>
After completion, create `.planning/quick/261130-wyl-landing-page-do-gestor-beauty-no-fronten/261130-wyl-SUMMARY.md`
</output>
