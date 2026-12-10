---
quick_id: 261209-log
type: quick
status: done
date: 2026-12-09
---

# Quick 261209-log: Tela de logs no painel de plataforma

## O pedido
"No admin do SGS preciso de uma tela de logs que eu possa observar as atividades e possíveis
erros." Decidido com o Daniel: só platform admin (todos os salões), erros do backend **e**
quebras na tela, e ampliar a auditoria do essencial que faltava.

## Situação encontrada
- `audit_log` já existia — append-only, RLS forçada, gravada de ~12 lugares — e **nenhuma tela
  lia**. A cobertura era só do sensível (contratos, crédito, acessos, módulos, noivas).
- **Erro não era guardado em lugar nenhum**: sem `formatError`, sem exception filter, sem
  Sentry. Exceção ia para o stdout do container e se perdia no deploy seguinte.

## O que mudou

### `platform_log` (tabela nova)
`kind` (`server_error` | `client_error` | `auth`), salão e usuário opcionais, `code`,
`operation`, `message`, `stack`, `request_id`, `url`, `user_agent`, `metadata`. Sem RLS, como
as outras tabelas de plataforma; `UPDATE` revogado do `sgs_app` (log não se reescreve).
Retenção de 90 dias por scheduler BullMQ diário.

### Captura
- **Plugin do Apollo** (`didEncounterErrors`), não `formatError`: só ali dá para saber quem
  chamava, porque `contextValue` é o mesmo objeto que `@CurrentUser()` e `@CurrentTenant()` leem.
- **Filtro HTTP** para as rotas REST, só 5xx — 404 e 429 são resposta, não falha.
- **Login**: `LOGIN_OK`, `LOGIN_UNKNOWN_EMAIL`, `LOGIN_WRONG_PASSWORD`, `ACCOUNT_UNVERIFIED`,
  `ASSISTANT_NO_LOGIN`, `ORGANIZATION_SUSPENDED`.
- **`POST /public/client-errors`**: a tela reporta a própria quebra, sem autenticação (tela
  branca costuma acontecer quando a sessão não carregou), com throttle de 10/min por IP, campos
  fixos, tamanho cortado e texto achatado.
- **Frontend**: `AppErrorBoundary` no lugar da tela branca + `window.onerror` e
  `unhandledrejection`, com dedupe e teto de 5 por sessão.

### Auditoria ampliada
`appointment.create`, `appointment.cancel`, `appointment.move`, `appointment.duration`,
`comanda.close`, `comanda.payment.add`, `comanda.payment.remove`, `service.price.update` —
todas dentro da transação da operação, então a linha nasce e morre com o que ela audita.

### Leitura e tela
`admin_list_audit` e `admin_list_audit_actions` (`SECURITY DEFINER`, conferindo
`is_platform_admin` no banco); `platform_log` por Prisma direto. Aba **Logs** no `/admin` com
duas visões — **Atividades** e **Sistema** — filtros de salão, período, ação/tipo e busca,
"carregar mais" e linha que abre com metadata e stack.

## Decisões
- **D-01**: duas visões, não uma. São duas perguntas: "o que a equipe fez" e "o que falhou".
  Misturar deixa o erro real escondido no meio do movimento normal do salão.
- **D-02**: evento de login vai para `platform_log`, não `audit_log`. No login a pessoa ainda
  não escolheu salão (`issueSession` devolve a lista de memberships) e
  `audit_log.organization_id` é NOT NULL — login falho nem teria organização.
- **D-03**: erro esperado não é erro. Validação, sessão vencida e falta de permissão ficam
  fora; as `UserError` dos payloads nem chegam ao plugin. Senão a tela viraria ruído.
- **D-04**: log **nunca** guarda senha, token nem dado pessoal de cliente. Das variáveis do
  GraphQL vai só a lista de chaves com o valor substituído (`input: objeto{clientId, fullName}`).
  O e-mail tentado no login fica: é log de acesso do próprio sistema, proporcional e necessário.
- **D-05**: `record()` é `void` e engole o próprio erro. Log quebrado não pode virar erro de
  resposta para quem está atendendo.
- **D-06**: retenção de 90 dias no `platform_log` e **nenhuma** no `audit_log`, que é ledger
  append-only de propósito (o `sgs_app` não tem `DELETE` nele).
- **D-07**: a rota de relato é pública mas estreita, e nada do corpo decide salão ou usuário —
  um relato anônimo não pode se passar por um salão.

## Verificação
- `platform-log.redact.spec.ts` (9 casos): segredo marcado sem rastro do valor, objeto
  aninhado só com nomes de campo, texto achatado, limites.
- `platform-log.classify.spec.ts` (5 casos): esperado x falha, 4xx x 5xx.
- `phase-logs-admin.e2e.spec.ts` (12 casos, verde): leitura com nome do salão e de quem fez,
  ordem, filtros, paginação com total do filtro, ações distintas; admin de salão e usuário
  comum **não leem**; login com senha errada e com e-mail inexistente ficam registrados sem a
  senha tentada aparecer; a rota pública grava achatando o texto e descarta relato sem mensagem.
- `phase3-appointments-move.e2e.spec.ts` (+4) e `phase3-comanda-payments.e2e.spec.ts` (+3):
  cada operação deixa a linha certa, e **operação recusada não deixa linha**.
- `log-format.test.ts` (11), `error-reporter.test.ts` (6), `admin-logs-tab.test.tsx` (12).
- `tsc --noEmit` e eslint nos dois apps; suíte de integração do backend inteira.

## Não entrou
- Tela de logs para o dono do salão (decidido: só platform admin).
- Alerta ativo (e-mail/push quando o erro aparece): hoje é consulta, não vigia.
- Agrupar erro repetido por assinatura ("isto aconteceu 40 vezes"): a tela lista evento por
  evento; com volume real isso vira o próximo passo.
