# Phase 13: Módulos por grupo de empresa - Research

**Researched:** 2026-12-02
**Domain:** Feature-gating por tenant em cima do sistema de acesso da fase 10 (NestJS + GraphQL schema-first + Prisma 5 + Postgres RLS; React + Apollo; Capacitor wrap)
**Confidence:** HIGH (tudo verificado direto no código do repo; nenhuma biblioteca nova é necessária)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Grupo com módulos padrão + exceção por empresa. A empresa herda do grupo; a exceção liga ou desliga um módulo só para ela.
- **D-02:** Módulo = conjunto de itens do catálogo de acesso da fase 10 (`access-catalog.ts`). O corte entra no cálculo de acesso (`resolveAccess`), para que menu, rotas (`AccessRoute`) e API (`PermissionGuard`) sigam juntos — mesma regra da fase 10 D-02.
- **D-03:** Desligar um módulo **nunca apaga dados**. Ao religar, tudo volta como estava.
- **D-04:** A regra da fase 10 D-08 ("Admin sempre vê tudo") passa a valer **só dentro dos módulos ligados** da empresa. Módulo desligado some também para o ADMIN.
- **D-05:** **Núcleo** — sempre ligado, não aparece como módulo para ligar/desligar: Início (`home`), Agenda (`agenda`), Clientes (`clientes-*`), Profissionais (`profissionais-*`, inclusive Perfis de acesso), Serviços (`servicos-*`), Categorias (`categorias`).
- **D-06:** Módulos (8): Comanda e caixa (`fin-comandas`, `conceder-desconto` + placeholders `fin-caixa`, `fin-motivos`); Financeiro (`fin-controle`, `fin-previsao`, `fin-despesas-fixas`, `fin-credito` + placeholders `fin-fluxo`, `fin-despesas`, `fin-clientes-debito`, `fin-contas`, `fin-exportacao`, `fin-antecipacao`); Comissões (`fin-comissoes`, `fin-regras-comissao` + placeholder `fin-pagamento-prof`); Produtos e estoque (`produtos-todos` + `produtos-ranking`); Pacotes (`pacotes-todos`); Eventos e noivas (`noivas`); Contratos (`contratos`); Comercial (`comercial-*`, inclui o derivado `comercial-whatsapp`).
- **D-07:** Dependências: **Contratos depende de Eventos e noivas**; **Comissões depende de Comanda e caixa**. Desligar o módulo base desliga o dependente junto, com aviso. O dependente só pode ser ligado com o base ligado.
- **D-08:** A migração cria 3 grupos: **Studio de noivas**, **Salão de beleza**, **Clínica de estética**.
- **D-09:** Matriz padrão: tudo ligado em Studio de noivas; Salão e Clínica têm tudo ligado exceto Eventos e noivas, Contratos e Comercial (desligados).
- **D-10:** Todas as empresas existentes (Studio JS Beauty e as 2 suspensas, hoje `segment = salon`) entram no grupo **Studio de noivas**, sem exceções. Nada muda para a Studio JS.
- **D-11:** Grupos **não são lista fixa**: o master cria, renomeia e define módulos de grupos novos pelo painel.
- **D-12:** `/admin` ganha abas **Clientes | Grupos**. A aba Grupos lista os grupos (nome, quantos módulos, quantas empresas) e permite criar/editar grupo com liga/desliga por módulo.
- **D-13:** Na edição da empresa: seletor de grupo + lista de módulos com liga/desliga simples. O que difere do grupo ganha a etiqueta **"exceção"**. Ao trocar a empresa de grupo, as exceções continuam valendo.
- **D-14:** Permissões no admin: **grupos só o master** (`isPlatformMaster`); **exceção de uma empresa, qualquer admin da plataforma** (`isPlatformAdmin`).
- **D-15:** **Grupo obrigatório** no formulário "Novo cliente". Substitui o campo `segment` (texto livre); a empresa já nasce com os módulos do grupo.
- **D-16:** No salão, módulo desligado **some sem aviso** (sem cadeado, sem "contrate").
- **D-17:** Mudar os módulos de um grupo vale **na hora** para todas as empresas do grupo, depois de uma confirmação que mostra quantas empresas serão afetadas. As exceções continuam valendo.
- **D-18:** Ao desligar um módulo (no grupo ou na empresa) que já tem dados, o admin vê um **aviso com o que fica oculto** (ex.: "A Studio JS tem 14 contratos e 3 grupos de noivas. Ficam ocultos, nada é apagado. Ao religar, volta tudo.").
- **D-19:** Vale na hora como na fase 10 D-13: a API recusa na próxima ação; o menu se atualiza sozinho em até ~1 minuto ou ao trocar de tela (web, iPhone e Android).
- **D-20:** **Agenda sem Comanda e caixa:** somem comanda, sinal e desconto. A agenda só marca, confirma e conclui o atendimento.
- **D-21:** **Ficha da cliente e Início:** partes de módulos desligados (contratos, comandas, débito/crédito, números do financeiro, grupos de noiva) **somem também**. Dados continuam guardados.
- **D-22:** **Comercial sem Contratos:** negócio ganho vira só cadastro de cliente; a opção "gerar contrato" some. O resto do funil continua.

### Claude's Discretion
- Modelo de dados: tabelas de grupo, módulos do grupo e exceções da empresa; `organizations.group_id` no lugar de `segment` (manter ou remover `segment` — escolher e registrar). Grupos são da plataforma (sem tenant); exceções são da empresa — escolher como ficam com o RLS e como o cálculo de acesso as lê no contexto do tenant.
- Onde mora o catálogo de módulos (sugestão: código puro ao lado do `access-catalog.ts`, com spec de paridade como o da fase 10) e como os ids de módulo ficam estáveis.
- Corte na API além dos itens: resolvers protegidos só por `@RequirePermission` (sem `@RequireAccess`) não passam pelo item. O módulo desligado precisa também tirar as permissões dele do conjunto efetivo — mapear quais resolvers/permissões pertencem a cada módulo e garantir que nenhum escape.
- Gates compostos (`CLIENTES_REF`, `CATALOGO_REF`): continuam passando por outro item ligado; garantir que um item desligado por módulo não vaze por eles.
- Onde fica `fin-credito`: manter em Financeiro conforme D-06, mas tratar o pagamento com crédito dentro da comanda de forma que não quebre quando Financeiro está desligado — escolher e registrar.
- Itens placeholder de Relatórios, Marketing e Configurações: ficam fora dos módulos até virarem telas reais.
- Avisos/push de módulos desligados (lembrete do Comercial, notificação de contrato) não devem ser enviados.
- Tela de Perfis de acesso (fase 10): esconder itens de módulos desligados.
- Auditoria de mudanças de grupo/exceção no audit log existente.
- Como contar "o que fica oculto" para o aviso do D-18 (consultas leves por módulo).
- Textos da interface em português simples, no tom das telas existentes.

### Deferred Ideas (OUT OF SCOPE)
- Recursos de clínica (anamnese/prontuário, pacote de sessões com saldo) como módulos novos.
- Grupo "Profissional autônoma" — o master cria pelo painel quando quiser.
- Módulo bloqueado como vitrine ("não incluído no seu plano").
- Planos, teste grátis e cobrança ligados a módulos.
</user_constraints>

<phase_requirements>
## Phase Requirements (propostos; a fase não tinha IDs mapeados)

| ID | Description | Research Support |
|----|-------------|------------------|
| MOD-01 | Catálogo de módulos em código puro (8 módulos, ids estáveis, itens, permissões, dependências) com spec de paridade contra `ACCESS_ITEMS`/menu | §Catálogo de módulos |
| MOD-02 | Modelo de dados: `company_groups`, `company_group_modules`, `organization_module_overrides`, `organizations.group_id`; migração com 3 grupos (D-09) e backfill Studio de noivas (D-10) | §Modelo de dados |
| MOD-03 | Cálculo do módulo efetivo (grupo + exceção + dependências) carregado por requisição, memoizado | §Carga por requisição |
| MOD-04 | `resolveAccess` corta itens E permissões de módulos desligados, inclusive ADMIN; gates compostos não vazam | §Corte em resolveAccess |
| MOD-05 | API recusa operações de módulo desligado (guard) com `ACCESS_DENIED`/`MODULE_DISABLED`; spec de inventário garante que toda operação pertence a Núcleo ou a um módulo | §Mapa de operações |
| MOD-06 | Operações do Núcleo que tocam outro módulo (agenda, ficha da cliente, comanda, ganho do Comercial) fazem corte no serviço | §Vazamentos no Núcleo |
| MOD-07 | Endpoints REST públicos (contrato por link, formulário de lead, extensão WhatsApp) respondem 404/neutro com módulo desligado | §Endpoints públicos |
| MOD-08 | Jobs/push/notificações de módulo desligado não disparam nem aparecem | §Efeitos colaterais |
| MOD-09 | Admin API: CRUD de grupo (master), exceção por empresa (admin), `grupo` obrigatório em criar cliente, pré-visualização "afeta N empresas" + "o que fica oculto" | §Admin |
| MOD-10 | Admin UI: abas Clientes/Grupos, seletor de grupo + módulos com etiqueta "exceção", confirmações | §Admin UI |
| MOD-11 | Frontend: `myAccess` expõe módulos; menu/rotas/telas do Núcleo seguem; Perfis de acesso oculta itens de módulo desligado | §Frontend |
| MOD-12 | Dependências D-07 aplicadas na leitura e na escrita (cascata com aviso) | §Dependências |
| MOD-13 | Auditoria das mudanças de grupo/exceção | §Auditoria |
| MOD-14 | Testes: unit (catálogo, resolve, inventário), integração (guard, RLS, migração, públicos, jobs), frontend, e2e Playwright | §Validation Architecture |
</phase_requirements>

## Summary

O sistema da fase 10 já faz 90% do trabalho: `resolveAccess` calcula por requisição o conjunto de itens e permissões; `PermissionGuard` aplica `@RequireAccess` + `@RequirePermission` a partir desse cálculo; o frontend (`myAccess` → `useAuthStore.access` → `hasAccessIn`, `AccessRoute`, `menuForAccess`) já trata **item ausente/desligado = some**. Portanto o corte por módulo deve entrar **dentro de `resolveAccess`** (D-02) recebendo o conjunto de módulos ligados da empresa: itens do módulo desligado viram `enabled:false` e as **permissões do módulo** são removidas de `rolePermissions`, de cada `item.permissions` e do agregado `permissions`. Remover permissões é indispensável: há três rotas de escape verificadas no código — (1) operações só com `@RequirePermission` (`checkAccess` com `gates.length===0` olha `rolePermissions`), (2) gates compostos `CATALOGO_REF`/`CLIENTES_REF` (um item de Núcleo ligado passa o gate e as permissões do papel cobririam `product.read`, `package.read`, `commission.read`), (3) `managerPermissions` de itens ganhos (ex.: `noivas` concede `contract.read`).

Os maiores riscos NÃO estão nos resolvers com item, e sim em: (a) **operações do Núcleo que devolvem/aceitam dados de outro módulo** sem nenhum gate de módulo (`createVisit` com sinal/desconto/pacote/bridal, `clientOverview` que devolve contratos, comandas abertas, grupos de noiva e crédito para quem só tem `CLIENTES_REF`, `Appointment.comandaCode/depositAmount/bridal*`); (b) **`updateAppointmentStatus` não permite `completed`** (só o fechamento da comanda conclui) — D-20 exige novo caminho de conclusão quando Comanda está desligada e `createVisit` hoje SEMPRE abre comanda (`comandaId: string` não nulo no payload); (c) **3 controllers REST públicos** (contrato por link, formulário de lead, extensão WhatsApp) que rodam por `orgId` da URL/token fora de qualquer guard; (d) **jobs**: tick de lembretes do Comercial e alertas de contrato iteram todas as orgs via `job_list_active_orgs()`; (e) **ganho de negócio** (`winCommercialDeal`) cria grupo + contrato incondicionalmente (D-22).

**Primary recommendation:** Criar `authz/modules/module-catalog.ts` (puro) + `module-resolve.ts` (grupo+exceção+dependências → `ReadonlySet<ModuleId>`), passar `enabledModules` como parâmetro **obrigatório** de `resolveAccess` (quebra de compilação nos 3 call sites + `timeline-guard`), carregar os módulos em `AccessService` (1 leitura extra por requisição, memoizada em `gqlCtx`), e expor `assertModuleEnabledTx(tx, module)` para os cortes de serviço/público/job. Grupos: tabelas de plataforma sem RLS; exceções: tabela por tenant com RLS padrão; admin lê/agrega cross-tenant só por funções `SECURITY DEFINER` (padrão `admin_list_clients`). Manter `organizations.segment` na tabela nesta fase (sem leitores), remover do GraphQL/UI.

## Standard Stack

Nenhuma biblioteca nova. Tudo com o stack existente (versões do repo; não houve necessidade de `npm view`).

### Core
| Library | Version (repo) | Purpose | Why Standard |
|---------|----------------|---------|--------------|
| NestJS + @nestjs/graphql (schema-first, `.graphql` em `src/graphql/schema/`) | 10.x | Resolvers/guards | Padrão do projeto; guard e decorators já existem |
| Prisma + `$queryRaw` | 5.x | Tabelas novas + funções SECURITY DEFINER | Migrações SQL manuais em `prisma/migrations/*` (padrão do repo); `TenantContextService.runWithTenant` |
| PostgreSQL 16 RLS (`sgs_migrator` cria, `sgs_app` roda; default privileges já dão GRANT em tabelas novas) | 16 | Isolamento | FORCE RLS nas tabelas de tenant |
| Jest 29 (backend unit + integration `--runInBand`), Vitest 2 (frontend), Playwright (apps/e2e) | — | Testes | Já configurados |

### Supporting
| Library | Purpose | When to Use |
|---------|---------|-------------|
| `common/audit-log.ts` `recordAudit(tx, …)` | Auditoria por org | Mudança de exceção/grupo (ver §Auditoria) |
| `MemberAccessPanel` / `AccessSwitch` (frontend) | Liga/desliga | Reuso na aba Grupos e na edição da empresa |
| react-hook-form + zod, shadcn `Dialog`/`Table`/`Tabs`/`Badge` | Admin UI | Já usados em `AdminClientsPage.tsx` (598 linhas) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Cortar dentro de `resolveAccess` | Guard separado `@RequireModule` em cada resolver | Duplica; esquece-se um resolver; contraria D-02. Só usar `assertModuleEnabledTx` onde NÃO há guard (público, jobs, cortes internos) |
| Tabela por linha `(group_id, module_id)` | `text[]`/jsonb em `company_groups` | Linhas: FK/PK simples, módulo novo no futuro = "ausente = desligado" seguro. jsonb dificulta contagem/consulta e validação |
| Cache Redis dos módulos | Leitura por requisição | D-19 pede "na próxima ação"; cache exige invalidação multi-instância. Custo real = 1–2 selects pequenos já memoizados por requisição. **Não cachear nesta fase** |

**Installation:** nenhuma.

## Architecture Patterns

### Catálogo de módulos (MOD-01)
Novo arquivo puro `apps/backend/src/authz/modules/module-catalog.ts` (sem I/O), ao lado de `access/`:

```typescript
export const MODULE_IDS = ['comanda','financeiro','comissoes','produtos','pacotes','eventos','contratos','comercial'] as const;
export type ModuleId = (typeof MODULE_IDS)[number];

export interface ModuleDef {
  id: ModuleId; label: string;
  items: readonly string[];          // ids de ACCESS_ITEMS (+ NON_MENU 'conceder-desconto')
  placeholderMenuIds: readonly string[]; // PLACEHOLDER_MENU_IDS que pertencem ao módulo (D-06)
  derivedMenuIds?: readonly string[];    // ex.: 'comercial-whatsapp'
  permissions: readonly Permission[];    // retiradas do conjunto efetivo quando desligado
  requires: readonly ModuleId[];         // D-07
}
```

Mapa módulo → itens / permissões (verificado em `access-catalog.ts` e `permissions.catalog.ts`):

| Módulo | Itens (ACCESS_ITEMS) | Permissões a podar quando desligado |
|---|---|---|
| comanda | `fin-comandas`, `conceder-desconto` | `comanda.read/write/close/reopen/discount` |
| financeiro | `fin-controle`, `fin-previsao`, `fin-despesas-fixas`, `fin-credito` | `financial.read`, `financial.expenseWrite`, `credit.read`, `credit.adjust` |
| comissoes (requires comanda) | `fin-comissoes`, `fin-regras-comissao` | `commission.read/write`, `commissionRecord.read` |
| produtos | `produtos-todos` | `product.read/write/adjustStock` |
| pacotes | `pacotes-todos` | `package.read/write` |
| eventos | `noivas` | `bridal.read/write/aiSuggest/scheduleOverride` |
| contratos (requires eventos) | `contratos` | `contract.read/write/payment/cancel/settings` |
| comercial | `comercial-painel/-leads/-pipeline/-lembretes/-relatorios/-config` (+ derivado `comercial-whatsapp`) | `commercial.read/write/manage` |

Todas as 5 permissões que ficam no Núcleo: `organization.*`, `member.*`, `role.read`, `category.*`, `service.*`, `client.*`, `appointment.*`, `notification.read`.

**Spec de paridade (como `access-catalog.spec.ts`):** (1) todo `ACCESS_ITEMS.id` está em exatamente um módulo OU na lista `CORE_ITEM_IDS` explícita (Núcleo: `agenda`, `clientes-todos`, `profissionais-todos`, `profissionais-perfis`, `servicos-todos`, `categorias`); (2) todo `PLACEHOLDER_MENU_IDS` está em um módulo OU em `UNOWNED_PLACEHOLDERS` (`rel-*`, `campanhas`, `config-*`, `clientes-*`, `profissionais-ranking`, `servicos-ranking`); `produtos-ranking` vai ao módulo produtos; (3) toda `Permission` está em um módulo OU em `CORE_PERMISSIONS`; (4) dependências sem ciclo; (5) o `menu-config.ts` (leitura de arquivo como o spec atual) não tem folha órfã.

Observação: `ACCESS_GATES` hoje referencia itens de vários módulos. Nenhuma mudança de gate é necessária — com os itens desligados e permissões podadas, o gate `CATALOGO_REF` passa por item de Núcleo (`servicos-todos`/`agenda`) mas falha em `PRODUCT_READ`/`PACKAGE_READ`/`COMMISSION_READ` por `MISSING_PERMISSIONS`. (Verificar no spec de resolve: `checkAccess(access, ['CATALOGO_REF'], ['product.read'])` com módulo produtos desligado → `ok:false`.)

### Corte em `resolveAccess` (MOD-04)
Assinatura nova (parâmetro obrigatório, para o compilador achar todos os call sites: `access.service.ts:33`, `access-admin.service.ts:101`, `bridal/timeline/timeline-guard.ts:199`, mais specs):

```typescript
resolveAccess({ roleName, rolePermissions, overrides, enabledModules: ReadonlySet<ModuleId> })
```

Algoritmo (aplicar **depois** do loop atual, para não mexer na lógica de override da fase 10):
1. `off = ModuleId[] não presentes em enabledModules`; `blockedItems = ∪ module.items`; `blockedPerms = ∪ module.permissions`.
2. `rolePermissions' = rolePermissions \ blockedPerms`.
3. Para cada item: se `blockedItems.has(id)` → `{enabled:false, source:'DEFAULT', defaultEnabled:false, permissions:∅, moduleDisabled:true}` (campo novo em `ResolvedItem`; frontend/Perfis usam para ocultar, não só desabilitar). Senão `permissions' = item.permissions \ blockedPerms` (cobre `managerPermissions` cross-módulo, ex.: `noivas` concede `contract.read`, `contratos` concede `bridal.read`, `agenda`→`CLIENT_*` é Núcleo e fica).
4. `permissions' = (rolePermissions' ∪ managerPermissions dos itens GANHOS e não bloqueados) \ blockedPerms`.
5. **Ramo ADMIN**: o `continue` do loop deixa `permissions: rolePermissions`; aplicar os mesmos passos 2–4 depois (D-04). Também remover `defaultEnabled` verdadeiro para itens bloqueados.
6. `checkAccess`: quando todos os itens do gate estão `enabled:false`, devolver `reason: 'MODULE_DISABLED'` se algum desses itens tem `moduleDisabled` (senão `ITEM_DISABLED`). `AccessDeniedError` já aceita `reason` livre; o frontend só trata `code === 'ACCESS_DENIED'` (`error-link.ts`), então **não desloga**. Mensagem mantém prefixo `FORBIDDEN:`.
7. `isGranted`/`hasCostVisibility`: `hasCostVisibility` usa `package.write || service.write || financial.read`; com Financeiro e Pacotes desligados, só `service.write` sobra — comportamento correto (custo some).

Consequências a testar: ADMIN com módulo `comercial` desligado: `commercialLeads` → `ACCESS_DENIED`; `products` com `produtos` desligado via `CATALOGO_REF` → `MISSING_PERMISSIONS`; ADMIN com `contratos` desligado e item `noivas` ligado: `contract.read` ausente de `access.permissions`.

### Dependências (MOD-12)
Função pura `closeModules(requested: Set<ModuleId>): Set<ModuleId>` aplica D-07 por ponto fixo (remove dependente se base ausente). Usar **na leitura** (defesa em profundidade — dado inconsistente no banco nunca liga dependente órfão) e na **escrita** (admin): ao desligar base, a mutation devolve `cascaded: ModuleId[]` e persiste dependentes como desligados; ao ligar dependente com base desligada → erro de validação PT-BR ("Ligue Comanda e caixa antes de ligar Comissões.").

**Lacuna a decidir (ver Open Questions #1):** D-07 só declara 2 dependências, mas há acoplamentos reais com Pacotes (contrato exige `packageId`; negócio ganho exige pacote; `addComandaPackage`; `createVisit.packageId`; `bridalAssistantSettings` é servido pelo `packages.resolver` sob `CATALOGO_REF`+`PACKAGE_READ`).

### Modelo de dados e RLS (MOD-02)
Migração nova `2026120X…_phase13_modules/migration.sql` (executada como `sgs_migrator`; sgs_app recebe GRANT por default privileges já existentes; confirmar o padrão `DO $$ … GRANT … TO sgs_app` usado em `20261106000000_phase5_fixed_expenses`):

```sql
-- Plataforma (sem tenant): sem organization_id, sem RLS. Escrita só pelos resolvers admin (guard + requireMaster).
CREATE TABLE company_groups (
  id uuid PRIMARY KEY DEFAULT gen_uuid_v7(),
  name varchar(80) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT uq_company_groups_name UNIQUE (name)
);
CREATE TABLE company_group_modules (
  group_id uuid NOT NULL REFERENCES company_groups(id) ON DELETE CASCADE,
  module_id varchar(30) NOT NULL,        -- validado no serviço contra module-catalog (como member_access_overrides.item_id)
  PRIMARY KEY (group_id, module_id)      -- só linhas LIGADAS; ausente = desligado
);
-- Tenant: exceção da empresa (padrão member_access_overrides: RLS por organization_id, FORCE)
CREATE TABLE organization_module_overrides (
  organization_id uuid NOT NULL REFERENCES organizations(id),
  module_id varchar(30) NOT NULL,
  enabled boolean NOT NULL,
  updated_by_user_id uuid NULL,          -- admin da plataforma NÃO é member (ver switchToClient); guardar user id, sem FK para members
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, module_id)
);
ALTER TABLE organization_module_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_module_overrides FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON organization_module_overrides
  USING (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid);

ALTER TABLE organizations ADD COLUMN group_id uuid NULL REFERENCES company_groups(id);
-- seed 3 grupos (UUIDs gerados na migração) + matriz D-09 + UPDATE organizations SET group_id = <studio> (D-10)
-- depois: ALTER COLUMN group_id SET NOT NULL
```

Pontos verificados:
- `organizations` tem `FORCE RLS` com `id = current_org`; dentro de `runWithTenant(orgId)` é possível ler `organizations.group_id` da própria org e fazer JOIN com `company_groups`/`company_group_modules` (sem RLS). `ck_organizations_segment` é CHECK em `segment` (não depende de grupo).
- Quem escreve exceção é admin de plataforma sem tenant → usa `runWithTenant(organizationId)` exatamente como `AdminService.updateClient` (WITH CHECK satisfeito). Quem escreve grupo (tabelas sem RLS) usa `prisma` direto.
- Leituras cross-tenant do admin (`listClients`, contagem de empresas por grupo, exceções de cada empresa, "o que fica oculto") **não podem** ler `organizations`/`organization_module_overrides` direto (FORCE RLS): usar funções `SECURITY DEFINER SET search_path = public, pg_temp` com checagem `users.is_platform_admin` no corpo, `REVOKE … FROM PUBLIC`, `GRANT EXECUTE … TO sgs_app` (padrão `admin_list_clients`, `job_list_active_orgs`).
- `admin_list_clients` precisa ser **recriada** (DROP + CREATE; mudou o RETURNS TABLE — precedente em `20260919000000_phase_roles_and_client_mgmt`): trocar `segment` por `group_id`, `group_name`, e acrescentar `module_overrides jsonb` (`[{moduleId, enabled}]`) para a tabela do admin saber o que é "exceção" sem N+1.
- Novas funções: `admin_list_groups(admin uuid)` → `(id, name, enabled_modules text[], org_count bigint)`; `admin_module_data_counts(admin uuid, org_ids uuid[])` → contagens por módulo (ver §Admin).
- **`organizations.segment`**: **manter a coluna** (e o CHECK) nesta fase; remover de `AdminClient`/inputs GraphQL, de `admin.service.ts`/`admin.resolver.ts`, de `admin.api.ts` e da UI. Nenhum outro leitor existe (grep: só admin + testes de fixtures que inserem `segment`). Remover a coluna numa migração futura, depois que fixtures de teste (`phase3-fixtures.ts`, `rls-isolation.spec.ts` etc. usam `segment`) migrarem. Registrar em STATE.md. `group_id` fica `NOT NULL` com FK; fixtures de teste que inserem orgs via SQL/Prisma precisam passar `group_id` (ou DEFAULT: ver pitfall #6).
- Prisma schema: adicionar `model CompanyGroup`, `CompanyGroupModule`, `OrganizationModuleOverride`, `Organization.groupId`; rodar `prisma generate` (client precisa dos modelos para `tx.organizationModuleOverride`; as funções SQL usam `$queryRaw`).

### Carga por requisição (MOD-03)
`AccessService.loadTx` hoje faz 1 `member.findFirst` com `ACCESS_SELECT`. Adicionar dentro da MESMA transação tenant:

```typescript
// authz/modules/module-load.ts
export async function loadEnabledModulesTx(tx: TenantPrismaClient): Promise<ReadonlySet<ModuleId>> {
  const rows = await tx.$queryRaw<{ module_id: string; source: 'group'|'override'; enabled: boolean }[]>`
    SELECT gm.module_id, 'group' AS source, true AS enabled
      FROM organizations o JOIN company_group_modules gm ON gm.group_id = o.group_id
     WHERE o.id = nullif(current_setting('app.current_organization', true), '')::uuid
    UNION ALL
    SELECT module_id, 'override', enabled FROM organization_module_overrides`;
  return effectiveModules(rows); // puro: grupo ∪ overrides(true) \ overrides(false), depois closeModules()
}
```

- Uma consulta extra (2 índices por PK) por requisição GraphQL; já memoizada por `gqlCtx.accessPromise`. REST público/jobs chamam `loadEnabledModulesTx(tx)` direto.
- `loadAccessManyTx` (push, alertas, `commercial-assignees.ts`) deve carregar os módulos **uma vez** e repassar a `toResolved` para cada membro — assim `membersWithItemTx` (push de agenda, lembretes comerciais, alertas de contrato) passa a respeitar módulos sem alterar os chamadores.
- `LoadedAccess` ganha `enabledModules: ReadonlySet<ModuleId>` (serviços do Núcleo recebem via resolver, sem nova leitura).
- Fail-closed: erro de leitura → exceção (não "tudo ligado").

### Mapa de operações → módulo (MOD-05)
Gerado por script sobre `*.resolver.ts` (todas as operações com `@Query/@Mutation/@ResolveField`). Guard hoje:

| Módulo | Resolvers / operações | Guard atual |
|---|---|---|
| comanda | `comandas.resolver.ts` (13 ops: `comanda`, `comandas`, `openWalkInComanda`, `add/removeComandaItem`, `linkComandaItemToContract`, `addComandaPackage`, `add/removeComandaPayment`, `closeComanda`, `reopenComanda`, `set/removeComandaDiscount`) | `@RequireAccess('fin-comandas')` + permissão |
| financeiro | `financial.resolver.ts` (`financialSummary`, `cashMovements` → `fin-controle`; `clientCreditBalances/Movements`, `adjustClientCredit` → `fin-credito`), `fixed-expense.resolver.ts` (`fin-despesas-fixas`/`fin-previsao`), `forecast.resolver.ts` (`fin-previsao`) | item + permissão |
| comissoes | `financial.resolver.ts` `commissionRecords/Totals` → `fin-comissoes`; `commissions.resolver.ts`: leituras `commissionRule(s)` via **`CATALOGO_REF`**, escritas via `fin-regras-comissao` | item/gate + permissão |
| produtos | `products.resolver.ts`: `products`/`product` via **`CATALOGO_REF`**; `lowStockCount`, `productStockMovements`, escritas → `produtos-todos` | gate/item + permissão |
| pacotes | `packages.resolver.ts`: `packages`, `package`, `visitPackageOptions`, `bridalAssistantSettings` via **`CATALOGO_REF`**; escritas `pacotes-todos`; `package-timeline.resolver.ts` | gate/item + permissão |
| eventos | `bridal.resolver.ts` (13 ops), `bridal/timeline/timeline.resolver.ts`, `bridal/ai/ai-schedule.resolver.ts` | `NOIVAS_CONTRATOS` (OU com `contratos`!) + permissão `bridal.*` |
| contratos | `contracts.resolver.ts`, `contract-payments.resolver.ts`, `contract-documents.resolver.ts` (`contractPdf`), `contract-preview.resolver.ts`, `contract-letterhead.resolver.ts`, `contract-alerts.resolver.ts` | `NOIVAS_CONTRATOS` ou `contratos` + permissão `contract.*` |
| comercial | `commercial*.resolver.ts` (~90 ops), `whatsapp-ext/extension.resolver.ts` | `COMERCIAL_NEGOCIOS` / `comercial-*` + `commercial.*` |
| Núcleo | `appointments` (`agenda`), `clients` (`CLIENTES_REF`/`clientes-todos`), `categories`, `services` (`CATALOGO_REF`), `members`/`invitation`/`access` (`profissionais-*`), `auth`, `notifications`, `device-tokens`, `push-config`, `admin` | — |

**Atenção ao gate `NOIVAS_CONTRATOS` = `['noivas','contratos']`:** como D-07 garante `contratos ⇒ eventos`, com Eventos desligado os dois itens estão desligados → ok. Com Eventos ligado e Contratos desligado, `contracts*` (permissão `contract.*` podada) falha por `MISSING_PERMISSIONS`/item `noivas` ligado. Isso é o comportamento desejado, mas a mensagem será "missing permissions"; aceitável (a UI nunca chama). Se quiser `MODULE_DISABLED` correto, trocar os gates dos resolvers de contrato para `'contratos'`. **Recomendação:** trocar `NOIVAS_CONTRATOS` por `'contratos'` em `contracts.*`, `contract-payments`, `contract-documents`, `contract-preview`, e manter `NOIVAS_CONTRATOS` só onde o contrato é de fato lido por quem tem noivas (Perfis; hoje `noivas` ganhado concede `contract.read` — a Fase 10 escolheu isso; **não mudar sem decisão**, é comportamento da fase 10). Decisão mínima segura: manter gates e confiar na poda de permissão.

**Spec de inventário de módulos (novo, MOD-05):** estender o padrão de `access-inventory.spec.ts` (lê `*.resolver.ts` por metadata): para cada operação com `@RequirePermission`, a permissão exigida deve pertencer a `module.permissions` OU `CORE_PERMISSIONS`; para cada `@RequireAccess` item/gate, os itens devem ser de módulo ou Núcleo. Falha se aparecer permissão sem dono — garante "nenhuma escapa" para operações futuras.

### Vazamentos no Núcleo (MOD-06) — o que a poda NÃO cobre
Operações do Núcleo (gate `agenda`/`CLIENTES_REF`) que expõem ou aceitam dados de outro módulo. Cada uma precisa de corte no serviço usando `access.enabledModules` (passar do resolver) ou `assertModuleEnabledTx`:

1. **`createVisit` / `createVisitTx`** (`appointments/visits.ts`): sempre chama `openComandaTx`/`findReusableComandaTx`, aceita `deposit` (grava `cashMovement`), `discount` (`grantVisitDiscountTx`), `packageId`, `bridal`. Com `comanda` desligado: não abrir comanda; rejeitar `deposit`/`discount` (erro PT-BR `MODULE_DISABLED`); com `pacotes` off rejeitar `packageId`; com `eventos` off rejeitar `bridal`. O payload `VisitPayload.comandaId` passa a **nullable** (`appointments.graphql` + frontend `onCreated`).
2. **Conclusão do atendimento sem comanda (D-20):** `SETTABLE_STATUSES = ['confirmed','in_progress']`, `TRANSITIONS` sem `completed`; `completed` só vem de `comandas/comanda-close.ts`. Com `comanda` desligado precisa de novo caminho: permitir `in_progress → completed` (e `confirmed → completed`?) em `updateAppointmentStatus` quando o módulo está off. Verificar efeitos que hoje nascem do fechamento da comanda (`completedCount`/`totalSpent` em `clientOverview`, push, bloqueio `BLOCKING_STATUSES` já inclui `completed`). **Maior item de trabalho "novo" da fase** — requer decisão de produto mínima (ver Open Questions #2).
3. **`Appointment` type** (`comandaId`, `depositAmount`, `comandaCode`, `comandaStatus`, `bridalGroupId/Name/EventKind/Role`): mascarar no serializador de `appointments.service.ts` conforme módulos (null / `"0.00"`).
4. **`clientOverview`** (`clients/client-overview.ts`): `bridalGroups`, `contracts` (usa `loadContractViews`), `openComandas`, `stats.creditBalance`, `stats.totalSpent`, `upcomingAppointments.comandaId/bridalGroupId` — hoje **nenhum corte por item da fase 10** (qualquer um com `CLIENTES_REF` recebe tudo). Aplicar corte por módulo: seção vazia `[]`/`"0.00"` (e nem executar a consulta). Aproveitar para decidir se também cortar por item (fora de escopo; não fazer).
5. **`clientHistory`** (`ClientHistoryRow.kind`: `comanda`, `contract_payment`, …): filtrar `kind`s de módulos desligados.
6. **`notifications` / `unreadNotificationCount`** (`ACCESS_EXEMPT`, sem item): notificações já existentes de `kind` de contrato/comercial continuam no sino. Filtrar por `kind → módulo` (`ALERT_KINDS` em `contract-alerts.service.ts` e kinds do comercial) na query e na contagem.
7. **Comanda (módulo ligado) usando outros módulos:** `addComandaItem` com produto (`produtos`), `addComandaPackage` (`pacotes`), `linkComandaItemToContract` (`contratos`), pagamento `client_credit` (`financeiro`) → checar módulo no serviço; ver §fin-credito.
8. **`winCommercialDeal`** (`commercial-win.service.ts`): ver §D-22.
9. **Leituras em serviços/pacotes** (`packages.resolver` `bridalAssistantSettings` servido sob `PACKAGE_READ`; `Package` `costItems/profit/...` ResolveFields): coerentes com poda; `commissionRule` lido em `ServicoForm`/`PacoteForm` (campo de comissão) some via `hasAccess('fin-regras-comissao')` no frontend.
10. **`members.resolver`**: `assistantDailyRate` (`bridal.resolver.ts:193`) usa `hasCostVisibility` — ok.

### D-22: Comercial sem Contratos
`winCommercialDeal` hoje exige `packageId` e `eventDate`, cria grupo de noiva (`newGroup`) + `contracts.createInTx` + `recordContractPaymentsTx` (se `depositPaid`) e grava `wonContractId`. Com `contratos` desligado (inclui "Eventos ligado, Contratos desligado" e "Eventos desligado"): executar só `resolveClient` + marcar negócio `won` com `wonClientId`, `wonContractId: null`, pular validações `PACKAGE_REQUIRED`/`EVENT_DATE_REQUIRED`/`BENEFICIARY_REQUIRED` (são do contrato), ignorar `depositPaid/depositLines`, nota de interação "Negócio ganho: cliente cadastrada". `CommercialWinPayload.contractId` já é nullable. Frontend: `WinDealDialog` esconde bloco de sinal e, ao concluir, navega para a ficha da cliente (hoje `navigate('/contratos/:id')`). Lead/negócio sem `packageId`: `DealFormDialog`/`DealInfoTab` consultam pacotes — com `pacotes` off esconder o seletor.

### fin-credito (escolha recomendada)
Manter `fin-credito` em Financeiro (D-06). Dentro da comanda, o crédito é método de pagamento (`CLIENT_CREDIT_METHOD` em `comanda-math.ts`; checagem de saldo em `comandas.service.ts:384`; `PaymentPanel.tsx` mostra callout/atalho; `comanda.clientCreditBalance` no payload). **Regra recomendada:**
- Financeiro desligado: `addComandaPayment` com método `client_credit` é recusado (`MODULE_DISABLED`, PT-BR "Crédito de cliente não está disponível."); `comanda.clientCreditBalance` volta `"0.00"`; frontend esconde callout/atalho/opção "Crédito" (usa `useHasAccess('fin-credito')`).
- `closeComanda`/`reopenComanda` de comanda que **já** tem linha de crédito (criada antes de desligar): **continua funcionando e registrando o movimento de crédito** (integridade do livro; D-03). Idem `recordCashMovement`, `commissionRecord.createMany` e `applyStockDelta` em `comanda-close.ts`: **continuam gravando mesmo com Financeiro/Comissões/Produtos desligados** (histórico completo ao religar; "nunca apaga/perde dados"). Não adicionar `if (module)` dentro do fechamento — só bloquear a *entrada nova* (adicionar item de produto/pacote/pagamento-crédito).

### Endpoints públicos (MOD-07)
Controllers `@Public()` + `ThrottlerGuard`, fora do `PermissionGuard`:

| Endpoint | Módulo | Comportamento recomendado com módulo off |
|---|---|---|
| `GET/POST public/contracts/:orgId/:token(/accept|/pdf)` (`contract-acceptance.service.ts` `view`, `accept`, `pdfDataForToken`) | contratos | Dentro do `runWithTenant(orgId)` já existente: `assertModuleEnabledTx(tx,'contratos')` → mesmo `NotFoundException` neutro de token inválido (não vazar que o módulo existe). Link já enviado deixa de aceitar; religar restaura (D-03) |
| `GET/POST public/leads/:orgId/:token` (`public-lead.service.ts` `load()`) | comercial | Em `load()`: se módulo off → `notFound()` (mesmo da página desativada). Não grava lead |
| `public/whatsapp-ext/*` (`extension-token.service.authenticate`, `extension-api.service`) | comercial | Em `authenticate()` após achar o token: módulo off → resposta de token inválido (401/403 genérica). Não revogar token (religar volta) |

Também `extension.resolver.ts` (autenticado, `COMERCIAL_NEGOCIOS`) já é coberto pelo guard.

### Efeitos colaterais: jobs, push e notificações (MOD-08)
- `commercial-reminders.service.ts` `tick()` itera `job_list_active_orgs()` e dispara push por lembrete; `push.service.ts:223` já filtra por `membersWithItemTx(..., 'comercial-lembretes')` — passa a respeitar módulo **automaticamente** quando `loadAccessManyTx` carregar módulos (ver §Carga). Ainda assim, no início do processamento de cada org no tick: `if (!modules.has('comercial')) continue;` (evita trabalho/lembrete de "auto follow-up").
- `contract-alerts.service.ts` `tick()` (e `runContractAlertsNow`): pular a org se `contratos` (ou `eventos`) off — **não** criar notificações nem auto-resolver as existentes (preserva estado ao religar); `membersWithItemTx(..., 'contratos')` (linha 192) já cobriria destinatários.
- `push.service.ts:120`: push de agenda ok (Núcleo); campos de comanda/noiva no corpo da notificação (`PushAppointmentView.bridalGroup`) devem omitir dados de módulo off.
- Notificações já gravadas: filtrar na leitura (ver Vazamentos #6).
- Outbox/BullMQ: nenhum outro processor depende de módulo (`push.processor`, `contract-alerts.processor`, `commercial-reminders.processor`).

### Auditoria (MOD-13)
`recordAudit(tx,{orgId, actorMemberId, action, entityType, entityId, metadata})` exige `organization_id` (tabela `audit_log` por tenant) e `actorMemberId` é FK de member — **o admin de plataforma não é member** (limite já documentado em `switchToClient`). Recomendação: `actorMemberId: null`, `metadata: { actorUserId, source:'platform_admin', moduleId, from, to }`, `action: 'org_module_override_set' | 'org_group_changed' | 'group_modules_changed'`. Mudança de exceção → 1 linha na org. Mudança de grupo (N orgs) → 1 linha por org afetada, escritas num loop com `runWithTenant(orgId)` após o commit do grupo (falha de auditoria numa org não deve desfazer o grupo: logar e seguir) **e** `Logger.warn` com `admin=<id> grupo=<id> afetou N empresas` (padrão do `AdminService`). Confiança MEDIUM nesta escolha (alternativa: tabela `platform_audit_log` — mais limpa, mas fora do que o CONTEXT pediu).

### Admin API e UI (MOD-09, MOD-10)
Estado atual (verificado): `AdminResolver` com `@PlatformAdmin()` + `PlatformAdminGuard` na classe; `requireMaster(userId)` (leitura `users.isPlatformMaster` no banco) e `requireClientAccess` por chamada. `adminCreateClient` recebe `segment?: string`; `AdminService.createClient` cria user+org+member ADMIN numa transação com `SET LOCAL app.current_organization`.

Adições (SDL em `src/graphql/schema/admin.graphql`):
```graphql
type AdminModule { id: String! label: String! requires: [String!]! }
type AdminGroup { id: UUID! name: String! enabledModules: [String!]! orgCount: Int! }
type AdminClient { ... groupId: UUID! groupName: String! effectiveModules: [String!]! moduleExceptions: [AdminModuleException!]! }  # remove segment
type AdminModuleException { moduleId: String! enabled: Boolean! }
extend type Query {
  adminModules: [AdminModule!]!                # catálogo (admin)
  adminGroups: [AdminGroup!]!                  # lista (admin lê; master edita)
  adminModuleChangePreview(input: AdminModuleChangePreviewInput!): AdminModulePreview!  # empresas afetadas + o que fica oculto + cascata
}
extend type Mutation {
  adminCreateGroup / adminUpdateGroup(input) / adminDeleteGroup(id)   # master; delete só sem empresas
  adminSetOrganizationGroup(input: {organizationId, groupId})         # admin (D-13)
  adminSetOrganizationModule(input: {organizationId, moduleId, enabled: Boolean})  # enabled null = remover exceção; admin
}
input AdminCreateClientInput { ...; groupId: UUID! }   # D-15
```
- Permissão: `adminCreate/Update/DeleteGroup` → `requireMaster`; `adminSetOrganizationModule`/`adminSetOrganizationGroup` → qualquer `PlatformAdminGuard`; leituras (`adminGroups`, `adminModules`) → qualquer admin. `adminSetClientStatus` etc. inalterados.
- `adminUpdateGroup` aplica `closeModules` (cascata) e devolve `cascaded`. Gravar exceção igual ao valor do grupo = apagar a linha (mesma regra de `override === defaultEnabled` da fase 10), então "exceção" na UI = linha presente com valor diferente do grupo. Ao mudar de grupo, exceções ficam (D-13) mas as que ficarem iguais ao novo grupo passam a não ser "exceção" (calcular na leitura; opcionalmente limpar redundantes).
- **`adminModuleChangePreview`** (D-17/D-18): entrada `{scope: GROUP|ORGANIZATION, groupId|organizationId, desiredModules}`. Saída: `affectedOrgCount` (grupo: `COUNT(*)` das orgs do grupo via função DEFINER **menos** as com exceção própria para o módulo — "As exceções continuam valendo"), `turningOff: [{moduleId, cascadedFrom?}]` e `hidden: [{organizationId, tradeName, counts:{ [moduleId]: {label, count} }}]` (limitar a top-N orgs; ex.: 20, mais "e outras M").
- **Contagens baratas "o que fica oculto"** (função `admin_module_data_counts(p_admin uuid, p_org_ids uuid[])` SECURITY DEFINER, 1 round-trip, usa índices de `organization_id`; contagens exatas porque são de uso raro e só do admin):
  - comanda → `comandas` (`status='open'` e total) ; financeiro → `cash_movements`, `fixed_expenses`, `client_credit_movements`; comissoes → `commission_records`, `commission_rules` (`deleted_at IS NULL`); produtos → `products`; pacotes → `packages`; eventos → `bridal_groups`; contratos → `contracts`; comercial → `commercial_leads`, `commercial_deals`. Filtrar `deleted_at IS NULL` onde existir; textos PT-BR conforme exemplo do D-18 ("14 contratos e 3 grupos de noivas"). Montar frase no serviço (função pura testável), não no SQL.
- `AdminService.createClient`: validar `groupId` existente (erro `GROUP_NOT_FOUND`/campo `groupId`), gravar `group_id` em `tx.organization.create`; sem `segment`. `createClient` já devolve DTO — acrescentar `groupId/groupName/effectiveModules`.
- **Frontend admin:** `AdminClientsPage.tsx` (598 linhas; Tailwind/shadcn, `useAdmin*Mutation` em `admin.api.ts`) vira página com `Tabs` (Clientes | Grupos). Nova `AdminGroupsTab` (tabela + `GroupFormDialog` visível só para master — `useAuthStore` já expõe flags de plataforma; conferir `isPlatformMaster` no store, se não existir ler via query `me`); `ClientModulesSection` no diálogo de edição (seletor de grupo + `AccessSwitch` por módulo + `Badge "exceção"`). Confirmações: `AlertDialog` com `preview` (obrigatória antes de gravar quando `turningOff.length>0` ou grupo com `orgCount>0`). Dependente desabilitado com tooltip quando base off. Reusar `AccessSwitch` (`features/access/components/AccessSwitch.tsx`) sem mudar a API dele — verificar props antes.
- Após gravar, o salão atualiza em ≤ ~1 min (poll de 60 s de `useMyAccessSync`) — nada a fazer para D-19; opcional: `ACCESS_CHANGED_EVENT` só vale na mesma sessão.

### Frontend: consumo (MOD-11)
Arquitetura atual (verificada): `MyAccessQuery` → `useAuthStore.access` → `hasAccessIn(access, id)` (item ausente/desligado = false; `access==null` = não esconde nada, a API protege) → `menuForAccess` (`menu-config.ts`), `AccessRoute`, `useHasAccess`/`useItemPermission` em ~15 componentes. Mobile (`apps/mobile`) é casca Capacitor apontando para o servidor web (`capacitor.config.ts` `server.url`) → **nenhuma mudança nativa**; só o web.

Mudanças:
1. `access.graphql`: `MyAccess.enabledModules: [String!]!`; `AccessItem.moduleDisabled: Boolean!` (ou simplesmente **omitir** itens de módulo desligado em `myAccess.items` — `hasAccessIn` já trata ausente como desligado; mais simples e menu/rotas/BottomNav/AppShell/Dashboard cards seguem sem alteração. **Recomendado: omitir em `myAccess`** e expor `enabledModules` para as telas do Núcleo). `permissions` do payload já vêm podadas.
2. Novo hook `useModuleEnabled(moduleId)` / `moduleEnabledIn(access, id)` em `access-hooks.ts`; regra "sem acesso carregado" = ligado (mesma filosofia: API protege).
3. Telas do Núcleo (cada uma recebe condicional + teste):
   - `AppointmentDetailsDialog.tsx`: linhas "Sinal", "Comanda" (código/status), texto "Para encerrar… feche a comanda", botão "Abrir/Finalizar na comanda" → só com `comanda`; link do grupo de noiva só com `eventos`. Com `comanda` off, mostrar ação "Concluir atendimento" (novo caminho do #2 de Vazamentos).
   - `VisitFormDialog.tsx` (1520 linhas): bloco "Sinal" (`depositOpen`), "Desconto" (`canDiscount` já via `conceder-desconto` — item some sozinho), seletor de pacote (`pacotes`), prefill/seção de noiva e `useBridalPermission` (`eventos`); `onCreated` com `comandaId: string | null`.
   - `DashboardPage.tsx`/`UpcomingContractsCard`/`OpenComandasCard`/`DayKpiStrip`/`ForecastCard`: já usam `useHasAccess` com itens → seguem automaticamente se itens vierem ausentes. Verificar que nenhum card chama query de módulo off antes do gate (usar `skip: !canX`).
   - `ClienteDetailPage.tsx`, `ClientSituation.tsx` (grupos, contratos, "Crédito", "Abrir comanda"), `ClientHistoryTab.tsx` (`openComandas`, filtro `kind` 'comanda'/contrato): esconder por módulo + servidor já devolve vazio.
   - `ComandaPage.tsx`/`PaymentPanel.tsx`/`AddItemDialog.tsx`: crédito (`fin-credito`), produtos (`produtos`), pacote (`pacotes`), vínculo a contrato (`contratos`), custos/comissão por `hasCostVisibility`.
   - `ServicoForm`/`PacoteForm`/`ProdutoForm`/`CommissionRuleForm`/`PackageServicesPicker`: campo de comissão/custo só com módulos correspondentes.
   - Comercial: `WinDealDialog.tsx` (ver D-22), `DealFormDialog`/`DealInfoTab` (pacote).
   - `BridalGroupFormDialog`/`ContractLinkCard` (noivas): já item-gated.
4. **Perfis de acesso** (`MemberAccessPanel`, `PerfisAcessoPage`, `MemberEditDialog`): o servidor devolve para `memberAccess`/`memberAccessOverview` só itens de módulos ligados — em `access-admin.service.ts` `buildView` filtrar `resolved.items` por `!moduleDisabled` e contar `adjustedCount` só nesses; `setMemberAccess` rejeita (ou ignora) `itemId` de módulo desligado com mensagem PT-BR (overrides já gravados ficam, voltam ao religar — consistente com D-03). `AccessAdminService` precisa de `loadEnabledModulesTx` (ele resolve o **alvo**, que é da mesma org do ator).
5. Rotas: `router.tsx` usa `AccessRoute items=[…]` → item ausente redireciona para home (`homePathFor(roleName, hasAgenda)`). Verificar que `/contratos/:id`, `/noivas/:id`, `/comercial/*` estão todas sob `AccessRoute`; adicionar teste que percorre as rotas do router e exige `AccessRoute` para toda rota de módulo.
6. `isPathEnabled` (feature flags de mock) é independente — não misturar.

### Recommended Project Structure
```
apps/backend/src/authz/modules/
├── module-catalog.ts         # puro: MODULE_IDS, MODULES, CORE_ITEM_IDS, CORE_PERMISSIONS
├── module-resolve.ts         # puro: effectiveModules(groupRows, overrides), closeModules, cascade
├── module-load.ts            # I/O: loadEnabledModulesTx, assertModuleEnabledTx
├── module-catalog.spec.ts    # paridade com ACCESS_ITEMS/PLACEHOLDER/menu/permissões
├── module-resolve.spec.ts
└── module-inventory.spec.ts  # toda operação de resolver pertence a Núcleo ou módulo
apps/backend/src/admin/
├── admin-groups.service.ts   # CRUD de grupo + exceções + preview + contagens
└── admin-module-text.ts      # puro: monta frase "N contratos e M grupos de noivas"
apps/backend/prisma/migrations/2026120XXXXXXX_phase13_modules/migration.sql
apps/frontend/src/features/admin/{pages/AdminGroupsTab.tsx, components/GroupFormDialog.tsx, components/ClientModulesSection.tsx, api/admin-groups.api.ts}
```

### Anti-Patterns to Avoid
- **Esconder só no menu / só itens.** Item desligado sem podar permissões deixa `@RequirePermission`-only e gates compostos passarem.
- **Cache de módulos entre requisições** (quebra D-19 em multi-instância).
- **`if (module)` dentro de `closeComandaTx`/fechamento** — cria buracos no livro-razão; bloquear só entrada nova.
- **Apagar `organization_module_overrides`/overrides de membro** ao desligar — D-03.
- **Ler `organizations`/`organization_module_overrides` cross-tenant com `prisma` direto** — FORCE RLS devolve 0 linhas silenciosamente; usar função DEFINER ou `runWithTenant`.
- **Dar ao admin de plataforma um `memberId`** para auditoria — FK; usar `null` + `actorUserId` no metadata.
- **Fail-open** em erro de carga de módulos.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Corte por módulo na API | Decorator `@RequireModule` espalhado em ~230 operações | Poda dentro de `resolveAccess` + inventário spec | Uma fonte de verdade; esquecimento vira falha de teste |
| Menu/rotas por módulo | Segunda lista de módulos no frontend | `myAccess` (itens ausentes + `enabledModules`) | `hasAccessIn`/`menuForAccess`/`AccessRoute` já fazem |
| Resposta de recusa | Novo tipo de erro | `AccessDeniedError` (`reason:'MODULE_DISABLED'`) | Frontend já não desloga em `ACCESS_DENIED` |
| Leitura cross-tenant do admin | `prisma.organization.findMany` | Funções `SECURITY DEFINER` com checagem `is_platform_admin` | RLS; padrão `admin_list_clients` |
| Isolamento da exceção | Filtro `where organizationId` manual | Policy `tenant_isolation` FORCE (padrão `member_access_overrides`) | Padrão do projeto |
| Liga/desliga | Novo componente de switch | `AccessSwitch` | Acessível (WCAG 2.1 AA) já testado |
| Auditoria | Tabela nova | `recordAudit` + `audit_log` | Já existe, append-only |

**Key insight:** o difícil não é gating, é **completude** (operações do Núcleo que tocam outros módulos e caminhos sem guard: público, jobs, serviços). Por isso testes de inventário + testes de integração por superfície valem mais que novo código.

## Runtime State Inventory

(Fase de migração parcial: `segment` → `group_id`.)

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `organizations.segment` (3 orgs, todas `salon`, CHECK `ck_organizations_segment`); nenhuma outra tabela usa `segment` | **Data migration** (backfill `group_id` = Studio de noivas para todas as orgs existentes, D-10) + **code edit** (novas orgs gravam `group_id`). `segment` fica sem leitores |
| Live service config | Nenhuma config de módulos fora do git; tokens públicos (formulário de lead, links de contrato, tokens de extensão WhatsApp) vivem no banco e não mudam | None — links/tokens permanecem; respondem 404 enquanto módulo off |
| OS-registered state | Schedulers BullMQ (`commercial-reminders-tick` `* * * * *`, contract-alerts) registrados no Redis, sem nome de módulo | None — o corte é dentro do tick |
| Secrets/env vars | Nenhuma referência a `segment`/módulos | None |
| Build artifacts | `apps/backend/dist/graphql/schema/admin.graphql` e `dist/admin/*.d.ts` com `segment` (artefato de build); Prisma Client gerado precisa `prisma generate`; `apps/e2e` fixtures e `backend/test/integration/*` inserem orgs com `segment` | Rebuild + `prisma generate`; atualizar fixtures de teste para `group_id` (ver pitfall #6) |

## Common Pitfalls

### Pitfall 1: Permissão escapa por `@RequirePermission` puro ou por gate composto
**What goes wrong:** módulo desligado, mas `products`/`commissionRules`/`packages` ainda respondem (gate `CATALOGO_REF` passa por `servicos-todos`; permissão vem de `rolePermissions`).
**Why:** `checkAccess` com `gates.length===0` e o per-item `permissions` herdam `rolePermissions` integral.
**How to avoid:** podar permissões em 3 lugares (`rolePermissions`, `item.permissions`, `permissions`), incluindo ramo ADMIN; spec parametrizado: para cada módulo off × cada operação do mapa → `ok:false`.
**Warning signs:** teste ADMIN com módulo off passando em query `products`.

### Pitfall 2: `managerPermissions` cruzadas
`noivas` GANHO concede `contract.read`/`appointment.*`; `contratos` concede `bridal.read`. **Avoid:** poda final em `permissions'` já remove (passo 4).

### Pitfall 3: Core que devolve dado de módulo (clientOverview, Appointment)
Não há guard de módulo; ADMIN com `contratos` off ainda veria contratos na ficha. **Avoid:** cortes por serviço + testes por superfície (lista §Vazamentos).

### Pitfall 4: Agenda sem comanda não conclui
`completed` só via fechamento da comanda; `createVisit` sempre abre comanda. Esquecer isso deixa Salão/Clínica com agenda inutilizável sem Comanda. Decisão + testes explícitos (D-20).

### Pitfall 5: RLS silenciosa
Ler `organizations`/overrides com `prisma` global retorna 0 linhas (fail-closed). Escrever exceção sem `runWithTenant` falha com 42501. Em jobs/públicos use `runWithTenant(orgId)`.

### Pitfall 6: Fixtures e inserts de teste que criam orgs
Dezenas de testes de integração criam `organizations` (via `adminPrisma` ou SQL com `segment`). Com `group_id NOT NULL` quebram em massa. **Avoid:** na migração, `group_id` com **DEFAULT** apontando para o grupo Studio (`DEFAULT '<uuid fixo do Studio de noivas>'` — UUID fixo na migração) OU manter nullable e tratar `NULL` como "sem módulos"? **Recomendado:** UUID fixo + DEFAULT apenas na coluna (código de produção sempre informa explicitamente; `adminCreateClient` exige `groupId`). Documentar e abrir tarefa futura para remover o DEFAULT.

### Pitfall 7: Contagens do aviso (D-18) como N consultas ou tabelas sem índice
Usar uma função com `GROUP BY`/`count(*)` por `organization_id = ANY($ids)`; limitar a top-N orgs listadas.

### Pitfall 8: Mudança de grupo e exceções redundantes
Trocar grupo pode tornar exceção redundante (igual ao novo grupo). Calcular "exceção" na leitura (`override.enabled !== groupHas(module)`); não depender de flag armazenada.

### Pitfall 9: ACCESS_EXEMPT e notificações antigas
`notifications` sem item continua exibindo notificações de contrato/comercial. Filtrar por kind.

### Pitfall 10: `loadAccessManyTx` fora do contexto de requisição
Push/alertas rodam em `runWithTenant(orgId)` — o carregamento de módulos depende de `app.current_organization`; sempre dentro do tx tenant.

## Code Examples

### Poda dentro de `resolveAccess` (esboço)
```typescript
// Source: padrão de apps/backend/src/authz/access/access-resolve.ts (adaptado)
const blockedItems = new Set<string>();
const blockedPerms = new Set<string>();
for (const m of MODULES) if (!input.enabledModules.has(m.id)) {
  m.items.forEach((i) => blockedItems.add(i));
  m.permissions.forEach((p) => blockedPerms.add(p));
}
const strip = (s: Iterable<string>) => new Set([...s].filter((p) => !blockedPerms.has(p)));
// … após montar `items`/`permissions` como hoje (inclusive ramo ADMIN):
for (const [id, it] of items) {
  items.set(id, blockedItems.has(id)
    ? { ...it, enabled: false, defaultEnabled: false, permissions: new Set(), moduleDisabled: true }
    : { ...it, permissions: strip(it.permissions) });
}
return { roleName, rolePermissions: strip(rolePermissions), items, permissions: strip(permissions) };
```

### Corte em serviço/público/job
```typescript
// module-load.ts
export async function assertModuleEnabledTx(tx: TenantPrismaClient, id: ModuleId, onOff: () => Error) {
  if (!(await loadEnabledModulesTx(tx)).has(id)) throw onOff();
}
// public-lead.service.ts load(): await assertModuleEnabledTx(tx, 'comercial', notFound);
// contract-acceptance.service.ts view/accept/pdfDataForToken: assertModuleEnabledTx(tx, 'contratos', notFoundLink);
```

### Migração: matriz D-09 e backfill D-10 (esboço)
```sql
INSERT INTO company_groups (id, name) VALUES
  ('<uuid-studio>', 'Studio de noivas'), (gen_uuid_v7(), 'Salão de beleza'), (gen_uuid_v7(), 'Clínica de estética');
INSERT INTO company_group_modules (group_id, module_id)
  SELECT g.id, m FROM company_groups g CROSS JOIN unnest(ARRAY['comanda','financeiro','comissoes','produtos','pacotes']) m;
INSERT INTO company_group_modules (group_id, module_id)
  SELECT id, m FROM company_groups CROSS JOIN unnest(ARRAY['eventos','contratos','comercial']) m WHERE name = 'Studio de noivas';
UPDATE organizations SET group_id = '<uuid-studio>';   -- como sgs_migrator (BYPASSRLS/owner): conferir que a migração enxerga todas as linhas (as migrações anteriores já fazem UPDATE em organizations)
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `organizations.segment` texto livre sem efeito | `group_id` → módulos efetivos | Esta fase | Substitui campo morto |
| Acesso = papel + overrides por pessoa (fase 10) | + corte por módulo da empresa, ADMIN dentro dos módulos ligados | Esta fase (D-04) | Muda a regra "Admin vê tudo" |

**Deprecated/outdated:** `segment` no GraphQL/UI do admin (remover); coluna permanece até limpeza futura.

## Open Questions

1. **Pacotes como dependência implícita (acoplamentos fora de D-07)**
   - Sabemos: contrato, ganho do Comercial, `createVisit.packageId`, `addComandaPackage`, `bridalAssistantSettings` usam `package.*`. D-07 não declara dependência de Pacotes.
   - Falta: o que acontece se Pacotes off com Eventos/Contratos/Comercial on (matrizes futuras/exceções).
   - Recomendação: **levar ao usuário/planejador** — sugerir D-07 adicional "Contratos depende de Pacotes" (e "Eventos" idem?). Se não, tratar graciosamente: serviço recusa `packageId` com erro PT-BR; UI esconde seletor. Nas 3 matrizes aprovadas (D-09) Pacotes está ligado em todos, então não bloqueia a fase; registrar como limite conhecido.
2. **Caminho de conclusão do atendimento sem Comanda (D-20)**
   - Sabemos: hoje `completed` só pelo fechamento; `createVisit` abre comanda sempre.
   - Falta: se "concluir" na agenda sem comanda deve (a) só mudar status ou (b) também atualizar estatísticas da cliente (`completedCount`, `lastVisitAt`; `totalSpent` fica 0 sem comanda).
   - Recomendação: (a) apenas status `completed` + `completed_at` se existir coluna; `clientOverview.stats.completedCount` conta `appointments.status='completed'` (verificar a consulta atual); `totalSpent` vem de comandas → 0.
3. **Perfis de acesso: o que fazer com overrides já gravados de item em módulo desligado**
   - Recomendação: manter no banco, ocultar na UI, ignorar no cálculo (item bloqueado), voltam ao religar.
4. **Auditoria multi-org**
   - Recomendação acima (linha por org + log); alternativa `platform_audit_log` se o usuário preferir.
5. **`NOIVAS_CONTRATOS` vs `'contratos'` nos resolvers de contrato** — manter (comportamento fase 10) vs. mensagem `MODULE_DISABLED` mais precisa. Recomendação: manter.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| PostgreSQL | migração, integração, RLS | ✓ (`/var/run/postgresql:5432 accepting connections`) | 16 (per stack) | — |
| psql | verificação manual | ✓ | — | — |
| Docker | stack de integração (PgBouncer) | ✓ binário presente | — | usar Postgres local se a suíte aceitar |
| Node | build/testes | ✓ | v26.9.0 (projeto declara 20 LTS — divergência de ambiente; não bloqueia) | — |
| pnpm | monorepo | ✓ | 9.15.4 | — |
| Redis/BullMQ | jobs (não necessário para testes unitários do tick; `tick()` é chamável direto) | não verificado | — | chamar `tick()` direto nos testes (padrão `phase4-contract-alerts`) |
| Playwright browsers | e2e | não verificado | — | rodar só unit/integration se ausente |

**Missing dependencies with no fallback:** nenhuma identificada. (Credenciais/roles `sgs_migrator`/`sgs_app` e URL de teste dependem de `apps/backend/test/integration/setup.ts` — verificar antes de executar.)

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Backend unit | Jest 29 (`apps/backend/jest.config.ts`, `testRegex .spec.ts` em `src/`) — `pnpm --filter @sgs/backend test` |
| Backend integration | Jest `jest-integration.config.ts`, `--runInBand`, setup `test/integration/setup.ts` (`adminPrisma`, `appPrisma`), fixtures `helpers/phase10-fixtures.ts` (`createPhase10World`, `gqlAs`, `setOverrideRow`) — `pnpm --filter @sgs/backend test:integration` |
| Frontend | Vitest 2 + Testing Library — `pnpm --filter @sgs/frontend test` (`vitest run`) |
| E2E | Playwright `apps/e2e` — `pnpm --filter e2e test:e2e` |
| Quick run | `pnpm --filter @sgs/backend exec jest src/authz` |
| Full suite | backend unit + integration + frontend vitest |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| MOD-01 | Catálogo ↔ ACCESS_ITEMS/menu/placeholders/permissões; sem ciclo | unit | `jest src/authz/modules/module-catalog.spec.ts` | ❌ Wave 0 |
| MOD-02 | Migração: 3 grupos, matriz D-09, orgs existentes no Studio, RLS da exceção | integration | `jest-integration modules-schema-smoke` | ❌ Wave 0 |
| MOD-03/12 | `effectiveModules` + `closeModules` (override, cascata, dependente órfão) | unit | `jest src/authz/modules/module-resolve.spec.ts` | ❌ Wave 0 |
| MOD-04 | `resolveAccess`: itens e permissões podados, ADMIN incluso, managerPermissions cruzadas, gates compostos | unit | `jest src/authz/access/access-resolve.spec.ts` (estender) | ✅ (estender) |
| MOD-05 | Inventário: toda operação/permissão pertence a Núcleo ou módulo | unit | `jest src/authz/modules/module-inventory.spec.ts` | ❌ Wave 0 |
| MOD-05 | Guard por módulo × ADMIN × MANAGER (comanda, financeiro, produtos via CATALOGO_REF, comissoes, contratos, comercial) → `ACCESS_DENIED` sem deslogar | integration | `jest-integration phase13-module-guard` | ❌ Wave 0 (modelo: `phase10-access-guard.e2e.spec.ts`) |
| MOD-06 | `createVisit` sem comanda; `clientOverview/clientHistory/Appointment` mascarados; conclusão sem comanda | integration | `jest-integration phase13-core-leaks` | ❌ Wave 0 |
| MOD-07 | Públicos: contrato por link, lead público, extensão com módulo off → 404/neutro; religar restaura | integration | `jest-integration phase13-public-endpoints` (modelo `phase4-public-acceptance`, `phase13-whatsapp-extension`) | ❌ Wave 0 |
| MOD-08 | tick comercial/alertas não notificam; notificações antigas filtradas | integration | `jest-integration phase13-side-effects` (modelo `phase4-contract-alerts`, `phase10-notifications`) | ❌ Wave 0 |
| MOD-09 | Admin: master vs admin; criar cliente exige grupo; preview "afeta N"; contagens; auditoria | integration | `jest-integration phase13-admin-groups` | ❌ Wave 0 |
| MOD-02/09 | RLS: exceção de org A invisível a org B; `sgs_app` não lê `organizations` cross-tenant | integration | `jest-integration phase13-rls-modules` (modelo `phase10-rls-access`, `rls-isolation.spec.ts`) | ❌ Wave 0 |
| MOD-10 | Aba Grupos, seletor + etiqueta "exceção", confirmações, master-only | frontend | `vitest run src/features/admin` | ❌ Wave 0 |
| MOD-11 | `useModuleEnabled`; telas do Núcleo (agenda, visita, ficha, dashboard, ganho); Perfis oculta itens; rotas de módulo sob `AccessRoute` | frontend | `vitest run src/features/access src/features/operations src/features/clients src/features/commercial` | parcial (estender `access-fixture.ts`) |
| MOD-14 | Fluxo ponta a ponta: admin desliga módulo da Studio de teste → salão perde menu/rota/API; religa | e2e | `playwright test modulos-por-grupo.spec.ts` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm --filter @sgs/backend exec jest src/authz` (módulos + access) e/ou `vitest run <pasta tocada>`.
- **Per wave merge:** backend unit completo + integração dos arquivos `phase13-*` e `phase10-*` (regressão da fase 10) + vitest completo.
- **Phase gate:** suíte completa verde (unit + integration + vitest), e2e de módulos antes de `/gsd:verify-work`. Rodar a suíte de integração existente inteira ao menos uma vez após a migração (pitfall #6: fixtures com `segment`/`group_id`).

### Wave 0 Gaps
- [ ] `apps/backend/src/authz/modules/module-catalog.spec.ts`, `module-resolve.spec.ts`, `module-inventory.spec.ts`
- [ ] `apps/backend/test/integration/helpers/phase13-fixtures.ts` — mundo com 2 orgs, grupos, overrides, admin de plataforma (master e não-master); helper `setGroupModules/setOrgOverride` (via `adminPrisma`)
- [ ] `phase13-module-guard`, `phase13-core-leaks`, `phase13-public-endpoints`, `phase13-side-effects`, `phase13-admin-groups`, `phase13-rls-modules` (integration)
- [ ] Atualizar fixtures existentes que criam orgs (`phase3-fixtures.ts`, `phase4-fixtures.ts`, `phase9-fixtures.ts`, `phase10-fixtures.ts`, `rls-isolation.spec.ts`, e2e `apps/e2e/support`) para `group_id` (DEFAULT na coluna reduz o impacto)
- [ ] `apps/frontend/src/features/access/__tests__/access-fixture.ts`: adicionar `enabledModules`
- [ ] `apps/frontend/src/features/admin/__tests__/` (inexistente hoje) para aba Grupos e seção de módulos
- [ ] `apps/e2e/tests/modulos-por-grupo.spec.ts`
- [ ] Framework install: nenhum.

## Project Constraints (from CLAUDE.md)
- Stack fixo: Node 20 LTS + NestJS 10 + GraphQL + Prisma 5 + PostgreSQL 16 + Redis 7; React 18 + Vite 5 + Apollo 3 + Tailwind 3 + shadcn/ui.
- **Multi-tenancy por RLS no PostgreSQL — não negociável** (tabela de exceção com FORCE RLS; leituras cross-tenant só por função `SECURITY DEFINER`).
- Compliance: LGPD, WCAG 2.1 AA (componentes de liga/desliga acessíveis), OWASP (checar master/admin **no banco** a cada chamada, como `requireMaster`; mensagens neutras em endpoints públicos).
- Testes: 80% de cobertura unitária no domínio; E2E para fluxos críticos; PR bloqueado em falha.
- Escopo de escrita: usar fluxo GSD (`/gsd:execute-phase`) — o planner/executor deve respeitar.
- Nenhum skill de projeto (`.claude/skills` ausente).

## Sources

### Primary (HIGH confidence — código do repo, lido diretamente)
- `apps/backend/src/authz/access/access-resolve.ts`, `access-catalog.ts`, `access.service.ts`, `access-admin.service.ts`, `access.resolver.ts`, `access.errors.ts`, `access-inventory.spec.ts`, `access-catalog.spec.ts`
- `apps/backend/src/authz/guards/permission.guard.ts`, `decorators/*`, `permissions.catalog.ts`
- Todos os `*.resolver.ts` (mapa de operações gerado por script) e controllers `public-contract.controller.ts`, `public-lead.controller.ts`, `whatsapp-ext/extension.controller.ts` + serviços respectivos
- `apps/backend/src/admin/admin.service.ts`, `admin.resolver.ts`, `graphql/schema/{admin,access,appointments,clients,commercial-win}.graphql`
- `apps/backend/src/appointments/{visits,appointment-status}.ts`, `clients/client-overview.ts`, `comandas/{comandas.service,comanda-close}.ts`, `commercial/commercial-win.service.ts`, `commercial/commercial-reminders.{service,scheduler}.ts`, `contracts/alerts/contract-alerts.service.ts`, `push/push.service.ts`, `common/audit-log.ts`
- Migrações: `20260502000000_init_identity_and_rls`, `20260918230000_platform_admin`, `20260919000000_platform_roles_and_client_mgmt`, `20261103000000_phase4_bridal_contracts` (`job_list_active_orgs`), `20261125000000_member_access_overrides`
- Frontend: `features/access/*`, `components/layout/menu-config.ts`, `AppShell.tsx`, `BottomNav.tsx`, `DashboardPage.tsx`, `AppointmentDetailsDialog.tsx`, `VisitFormDialog.tsx`, `ClientSituation.tsx`, `ClientHistoryTab.tsx`, `WinDealDialog.tsx`, `config/features.ts`, `AdminClientsPage.tsx`, `apps/mobile/capacitor.config.ts`
- `.planning/phases/13-.../13-CONTEXT.md`

### Secondary / Tertiary
- Nenhuma fonte externa usada (fase interna; sem bibliotecas novas). Não foi necessário Context7.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — sem dependências novas; padrões copiados de migrações/serviços existentes.
- Architecture (poda em `resolveAccess`, modelo de dados, RLS, funções DEFINER): HIGH — verificada a mecânica do guard, `checkAccess` e RLS no código.
- Mapa de operações/vazamentos: HIGH para resolvers com decorators (script); MEDIUM para a lista de vazamentos do Núcleo (leitura dirigida dos arquivos principais; planner deve fazer varredura final com o spec de inventário e greps em `tx.comanda*|tx.contract*|tx.bridal*` fora dos módulos).
- Frontend: MEDIUM-HIGH — pontos listados lidos por grep; telas grandes (`VisitFormDialog` 1520 linhas, `ComandaPage`) precisam de leitura detalhada na execução.
- Auditoria multi-org: MEDIUM (escolha de design).
- Pitfalls: HIGH.

**Research date:** 2026-12-02
**Valid until:** ~30 dias (código interno; invalida se novas operações/resolvers forem adicionados antes da execução — o spec de inventário protege).
