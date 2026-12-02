# Phase 13: Módulos por grupo de empresa - Context

**Gathered:** 2026-12-02
**Status:** Ready for planning

<domain>
## Phase Boundary

O admin da plataforma (`/admin`) passa a ter **grupos de empresa** com **módulos** ligados por padrão. Cada empresa pertence a um grupo, herda os módulos dele e pode ter **exceção** (um módulo ligado ou desligado só para ela). Módulo desligado some do menu, das telas que o mostram por dentro e é recusado pela API, para todas as pessoas da empresa, inclusive a Administradora do salão.

Fora desta fase: recursos novos de clínica (anamnese, pacote de sessões com saldo), planos/cobrança, cadastro público. Esta fase entrega a estrutura e o admin; não cria funcionalidade nova de salão.

</domain>

<decisions>
## Implementation Decisions

### Modelo (decidido antes da discussão, 2026-12-02)
- **D-01:** Grupo com módulos padrão + exceção por empresa. A empresa herda do grupo; a exceção liga ou desliga um módulo só para ela.
- **D-02:** Módulo = conjunto de itens do catálogo de acesso da fase 10 (`access-catalog.ts`). O corte entra no cálculo de acesso (`resolveAccess`), para que menu, rotas (`AccessRoute`) e API (`PermissionGuard`) sigam juntos — mesma regra da fase 10 D-02.
- **D-03:** Desligar um módulo **nunca apaga dados**. Ao religar, tudo volta como estava.
- **D-04:** A regra da fase 10 D-08 ("Admin sempre vê tudo") passa a valer **só dentro dos módulos ligados** da empresa. Módulo desligado some também para o ADMIN.

### Módulos e o que cada um contém
- **D-05:** **Núcleo** — sempre ligado, não aparece como módulo para ligar/desligar: Início (`home`), Agenda (`agenda`), Clientes (`clientes-*`), Profissionais (`profissionais-*`, inclusive Perfis de acesso), Serviços (`servicos-*`), Categorias (`categorias`).
- **D-06:** Módulos (8), com seus itens do catálogo/menu:
  | Módulo | Itens |
  |---|---|
  | Comanda e caixa | `fin-comandas`, `conceder-desconto` (+ placeholders `fin-caixa`, `fin-motivos`) |
  | Financeiro | `fin-controle`, `fin-previsao`, `fin-despesas-fixas`, `fin-credito` (+ placeholders `fin-fluxo`, `fin-despesas`, `fin-clientes-debito`, `fin-contas`, `fin-exportacao`, `fin-antecipacao`) |
  | Comissões | `fin-comissoes`, `fin-regras-comissao` (+ placeholder `fin-pagamento-prof`) |
  | Produtos e estoque | `produtos-todos` (+ `produtos-ranking`) |
  | Pacotes | `pacotes-todos` |
  | Eventos e noivas | `noivas` |
  | Contratos | `contratos` |
  | Comercial | `comercial-*` (inclui o derivado `comercial-whatsapp`) |
- **D-07:** Dependências: **Contratos depende de Eventos e noivas**; **Comissões depende de Comanda e caixa**. Desligar o módulo base desliga o dependente junto, com aviso. O dependente só pode ser ligado com o base ligado.

### Grupos iniciais
- **D-08:** A migração cria 3 grupos: **Studio de noivas**, **Salão de beleza**, **Clínica de estética**. (Profissional autônoma não entra agora; o master pode criá-lo pelo painel.)
- **D-09:** Matriz padrão aprovada:
  | Módulo | Noivas | Salão | Clínica |
  |---|---|---|---|
  | Comanda e caixa | ✓ | ✓ | ✓ |
  | Financeiro | ✓ | ✓ | ✓ |
  | Comissões | ✓ | ✓ | ✓ |
  | Produtos e estoque | ✓ | ✓ | ✓ |
  | Pacotes | ✓ | ✓ | ✓ |
  | Eventos e noivas | ✓ | – | – |
  | Contratos | ✓ | – | – |
  | Comercial | ✓ | – | – |
- **D-10:** Todas as empresas existentes (Studio JS Beauty e as 2 suspensas, hoje `segment = salon`) entram no grupo **Studio de noivas**, sem exceções. Nada muda para a Studio JS.
- **D-11:** Grupos **não são lista fixa**: o master cria, renomeia e define módulos de grupos novos pelo painel (ex.: Barbearia, Unhas e cílios).

### Tela do admin
- **D-12:** `/admin` ganha abas **Clientes | Grupos**. A aba Grupos lista os grupos (nome, quantos módulos, quantas empresas) e permite criar/editar grupo com um liga/desliga por módulo.
- **D-13:** Na edição da empresa: seletor de grupo + lista de módulos com **liga/desliga simples**. O que difere do grupo ganha a etiqueta **"exceção"**. Ao trocar a empresa de grupo, as exceções continuam valendo.
- **D-14:** Permissões no admin: **grupos só o master** (`isPlatformMaster`); **exceção de uma empresa, qualquer admin da plataforma** (`isPlatformAdmin`).
- **D-15:** **Grupo obrigatório** no formulário "Novo cliente". Substitui o campo `segment` (texto livre) de hoje; a empresa já nasce com os módulos do grupo.

### Ligar e desligar na prática
- **D-16:** No salão, módulo desligado **some sem aviso** (sem cadeado, sem "contrate"; ainda não há planos).
- **D-17:** Mudar os módulos de um grupo vale **na hora** para todas as empresas do grupo, depois de uma confirmação que mostra quantas empresas serão afetadas. As exceções de cada empresa continuam valendo.
- **D-18:** Ao desligar um módulo (no grupo ou na empresa) que já tem dados, o admin vê um **aviso com o que fica oculto** (ex.: "A Studio JS tem 14 contratos e 3 grupos de noivas. Ficam ocultos, nada é apagado. Ao religar, volta tudo.").
- **D-19:** Vale na hora como na fase 10 D-13: a API recusa na próxima ação; o menu se atualiza sozinho em até ~1 minuto ou ao trocar de tela (web, iPhone e Android).

### Módulo dentro de telas do Núcleo
- **D-20:** **Agenda sem Comanda e caixa:** somem comanda, sinal e desconto. A agenda só marca, confirma e conclui o atendimento.
- **D-21:** **Ficha da cliente e Início:** partes de módulos desligados (contratos, comandas, débito/crédito, números do financeiro, grupos de noiva) **somem também**. Dados continuam guardados.
- **D-22:** **Comercial sem Contratos:** negócio ganho vira só cadastro de cliente; a opção "gerar contrato" some. O resto do funil continua.

### Claude's Discretion
- Modelo de dados: tabelas de grupo, módulos do grupo e exceções da empresa; `organizations.group_id` no lugar de `segment` (manter ou remover `segment` — escolher e registrar). Grupos são da plataforma (sem tenant); exceções são da empresa — escolher como ficam com o RLS e como o cálculo de acesso as lê no contexto do tenant.
- Onde mora o catálogo de módulos (sugestão: código puro ao lado do `access-catalog.ts`, com spec de paridade como o da fase 10) e como os ids de módulo ficam estáveis.
- **Corte na API além dos itens:** resolvers protegidos só por `@RequirePermission` (sem `@RequireAccess`) não passam pelo item. O módulo desligado precisa também tirar as permissões dele do conjunto efetivo — pesquisador deve mapear quais resolvers/permissões pertencem a cada módulo e garantir que nenhum escape.
- Gates compostos (`CLIENTES_REF`, `CATALOGO_REF`): continuam passando por outro item ligado; garantir que um item desligado por módulo não vaze por eles.
- Onde fica `fin-credito` (crédito da cliente é usado como forma de pagamento na comanda): manter em Financeiro conforme D-06, mas tratar o pagamento com crédito dentro da comanda de forma que não quebre quando Financeiro está desligado — escolher e registrar.
- Itens placeholder de Relatórios, Marketing e Configurações: ficam fora dos módulos até virarem telas reais.
- Avisos/push de módulos desligados (ex.: lembrete do Comercial, notificação de contrato) não devem ser enviados.
- Tela de Perfis de acesso (fase 10): esconder itens de módulos desligados.
- Auditoria de mudanças de grupo/exceção no audit log existente.
- Como contar "o que fica oculto" para o aviso do D-18 (consultas leves por módulo).
- Textos da interface em português simples, no tom das telas existentes.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Direção de produto
- `.planning/PRODUCT_DIRECTION.md` — diretriz da plataforma modular por nichos: templates como conjuntos de módulos, ativação posterior, dependências declaradas, preservar histórico.
- `.planning/ROADMAP.md` §"Phase 13" — objetivo e decisões iniciais da fase.

### Fase 10 (base desta fase)
- `.planning/phases/10-permiss-es-por-usu-rio/10-CONTEXT.md` — decisões de acesso por item (D-02, D-08, D-13 em especial).
- `apps/backend/src/authz/access/access-catalog.ts` — catálogo de itens, placeholders, gates, ligação com `menu-config.ts`.
- `apps/backend/src/authz/access/access-resolve.ts` — `resolveAccess`; ponto onde entra o corte por módulo (inclusive o ramo do ADMIN).
- `apps/backend/src/authz/access/access.service.ts` — carrega o acesso do membro por requisição.
- `apps/backend/src/authz/guards/permission.guard.ts` — aplicação de `@RequireAccess`/`@RequirePermission` na API.
- `apps/backend/src/authz/permissions.catalog.ts` — permissões e papéis.
- `apps/frontend/src/components/layout/menu-config.ts` — menu; ids iguais aos do catálogo.
- `apps/frontend/src/features/access/use-my-access.ts`, `AccessRoute.tsx` — menu e rotas no frontend.

### Admin da plataforma
- `apps/backend/src/admin/admin.service.ts`, `admin.resolver.ts` — criar/editar empresa (`segment` hoje), master x admin.
- `apps/backend/src/authz/guards/platform-admin.guard.ts` — guarda do admin.
- `apps/frontend/src/features/admin/pages/AdminClientsPage.tsx` — tela atual do `/admin`.
- `apps/backend/prisma/schema.prisma` — `model Organization` (`segment`, `status`), `model User` (`isPlatformAdmin`, `isPlatformMaster`).

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `resolveAccess` + `ACCESS_ITEMS`: já calculam itens ligados por pessoa a cada requisição; o módulo vira um filtro a mais antes do ajuste por pessoa.
- `PermissionGuard` + `@RequireAccess`: já recusa com `ACCESS_DENIED` sem deslogar; reaproveitar a mesma resposta para módulo desligado.
- `use-my-access` / `AccessRoute`: menu e rotas já obedecem ao acesso resolvido, com atualização periódica (fase 10 D-13).
- `MemberAccessPanel` / `AccessSwitch`: componentes de liga/desliga por área, reaproveitáveis na aba Grupos e na edição da empresa.
- `AdminClientsPage`: tabela de clientes e diálogos de criar/editar, onde entram o seletor de grupo e os módulos.

### Established Patterns
- Domínio puro sem I/O no catálogo, com spec de paridade backend ↔ menu.
- Recheck no banco em toda chamada sensível (PlatformAdminGuard, papel do banco no PermissionGuard).
- RLS com `FORCE ROW LEVEL SECURITY` nas tabelas do tenant; papéis `sgs_migrator` x `sgs_app`.

### Integration Points
- `access.service.ts` precisa carregar os módulos efetivos da empresa (grupo + exceções) junto com o membro.
- Telas do Núcleo com partes de outros módulos: `features/operations/components/calendar/AppointmentDetailsDialog.tsx`, `VisitFormDialog.tsx`, `pages/DashboardPage.tsx`, `pages/ClienteDetailPage.tsx`, `features/clients/components/ClientHistoryTab.tsx`, `ClientSituation.tsx`, fluxo de ganho do Comercial.
- Admin: `adminCreateClient` / `adminUpdateClient` passam a receber grupo; novos resolvers de grupos e exceções.

</code_context>

<specifics>
## Specific Ideas

- Exemplo que motivou a fase: o que existe hoje serve ao studio de noivas; uma clínica de estética reaproveita quase tudo e só desliga Eventos, Contratos e Comercial (e depois ganha anamnese e sessões).
- Aviso ao desligar com dados, no formato: "A Studio JS tem 14 contratos e 3 grupos de noivas. Ficam ocultos, nada é apagado. Ao religar, volta tudo."
- Confirmação ao mudar grupo: "isto afeta N empresas".

</specifics>

<deferred>
## Deferred Ideas

- Recursos de clínica (anamnese/prontuário, pacote de sessões com saldo) como módulos novos — próxima fase.
- Grupo "Profissional autônoma" — o master cria pelo painel quando quiser.
- Módulo bloqueado como vitrine ("não incluído no seu plano") — quando houver planos e cobrança.
- Planos, teste grátis e cobrança ligados a módulos — fase própria.

</deferred>

---

*Phase: 13-modulos-por-grupo-de-empresa*
*Context gathered: 2026-12-02*
