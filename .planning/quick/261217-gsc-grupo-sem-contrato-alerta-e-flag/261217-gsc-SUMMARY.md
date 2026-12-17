# 261217-gsc — Alerta de grupo sem contrato, com dispensa por grupo

## O que mudou
- **Banco** (`20261217120000_group_without_contract`): `bridal_groups.contract_not_required`
  (bool, default false) e `contract_not_required_reason` (varchar 120);
  `contract_settings.alert_group_without_contract_days` (int, default 30).
- **Alerta** (`alert-candidates.ts`): oitavo kind, `bridal_group_without_contract`, com a
  entrada `AlertGroupInput`. Alerta quando o grupo está ativo, o evento é de hoje em diante
  e cai dentro da janela, não tem contrato não cancelado e não está dispensado.
  `entityType: 'bridal_group'`, `state` = data do evento, e a mensagem diz quantos
  atendimentos já estão na agenda ("4 atendimento(s) já agendado(s)" x "ainda sem
  agendamentos") — é a diferença entre esquecimento e evento em cima da hora.
- **Serviço** (`contract-alerts.service.ts`): a query de grupos ativos que já existia para o
  sinal de acompanhante ganhou `contracts` (não cancelados) e `contractNotRequired`, e
  monta `groups` ao lado de `companions`. Nada mudou no dedupe, na auto-resolução, no sino
  nem no e-mail de resumo.
- **Configurações**: `alertGroupWithoutContractDays` ponta a ponta (serviço, SELECT da linha,
  `checkInt` 0–365, GraphQL, aba Configurações do contrato).
- **Grupo**: `contractNotRequired`/`contractNotRequiredReason` em `BridalGroup` e
  `BridalGroupFieldsInput`, validados em `validateGroupFields` (omitido no update = mantém,
  igual a `companionsReadyBy`) e serializados para a tela.
- **`createContract` limpa a dispensa** do grupo no commit: contrato no sistema e dispensa
  de contrato não convivem.
- **Telas**: caixa "Contrato fora do sistema (papel ou evento avulso)" no formulário do grupo,
  com o motivo aparecendo só quando marcada; a legenda do status no detalhe passou a dizer
  "Sem contrato" / "Contrato fora do sistema — <motivo>" em vez de ficar muda; na lista,
  "Sem contrato" virou aviso (`text-warning-700`) e a dispensa aparece como "Fora do sistema"
  com o motivo no title.

## Decisões
- **Dispensa por grupo, não por org** (decidido com o Daniel): a exceção é do evento —
  contrato de papel de antes do sistema, debutante que só quer make —, não da casa. Uma chave
  na organização desligaria a vigilância para todo mundo.
- **Rascunho conta como contrato.** O alerta é sobre evento que ninguém começou a formalizar;
  contrato em `draft` já é negociação no sistema e tem alerta próprio (`contract_not_accepted`
  depois do link).
- **Janela padrão de 30 dias**, configurável: avisar na véspera é tarde, avisar um ano antes é
  ruído. Janela 0 alerta só no dia do evento (testado).
- **Não bloqueia cronograma nem agenda.** O produto permite evento sem contrato de propósito
  (`contratos` depende de `eventos`, não o contrário, e pode estar desligado); o conserto é
  vigiar, não travar. `confirmBridalTimeline` continua sem olhar contrato.
- **Org com Contratos desligado não roda**, como já era: para ela, grupo sem contrato é o normal.
- **O motivo cai junto com a flag.** Desmarcar a dispensa zera o motivo, para não sobrar
  justificativa de uma dispensa que não existe mais.
- **Sem kind novo no banco**: `notifications.kind` não tem constraint e a tela monta o texto do
  `payload`, então o alerta entrou sem migração de enum nem rótulo de interface.

## Verificação
- `npx jest --config jest.config.ts src/contracts/alerts/alert-candidates.spec.ts` → 21 testes,
  4 novos (janela, evento hoje com contagem de agendamentos, as quatro exclusões, janela zerada).
- `npx jest --config jest.config.ts` (backend inteiro) → 88 suítes, 1068 testes.
- `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-contract-alerts.e2e.spec.ts`
  → 11 testes, 2 novos: o alerta nasce com `appointmentCount` no payload e **se auto-resolve
  quando a dispensa é marcada**; evento distante não alerta.
- Também em integração: `phase4-alerts-boot`, `phase4-bridal-group`, `phase4-bridal-schedule`,
  `phase42-timeline-preview`, `phase10-bridal-access`, `phase9-win-deal` → 61 testes.
- `npx vitest run src/features/bridal` → 23 arquivos, 186 testes, com o novo caso de tela
  (marcar a dispensa envia flag + motivo; o motivo só aparece depois de marcar).
- `npx vitest run` (frontend inteiro) → 205 arquivos, 1528 testes.
- `npx tsc --noEmit -p tsconfig.json` nas duas pontas.

## Ajustes em teste existente
- `phase4-contract-alerts`: o cenário do sinal de acompanhante criava grupo sem contrato e
  passou a disparar os dois alertas. O grupo da fixture agora nasce com a dispensa
  (`insertBridalGroupRow({ contractNotRequired: true })`), para o teste seguir sendo sobre o sinal.
- `bridal-group-detail`: "sem contrato não mostra legenda de contrato" virou "mostra 'Sem
  contrato'" — é a mudança de comportamento pedida, não uma regressão.
- Mocks de `ContractSettings` e das variáveis de `createBridalGroup` ganharam os campos novos.

## O que não entrou
- Rebaixar "Novo grupo" a ação secundária na `/noivas` (a terceira sugestão da conversa):
  mudança de hierarquia visual, vale um quick próprio.
- Push no celular para este alerta: por ora só sino e e-mail de resumo, como os demais.
- Campo de origem do grupo (`comercial | contrato | manual | migracao`): mais amplo que o
  problema.
- Backfill: grupos que já existem nascem com a flag falsa. Na primeira execução depois do
  deploy, todo grupo ativo sem contrato dentro de 30 dias do evento vira alerta de uma vez —
  é o passivo que ninguém via, mas no staging pode chegar como uma lista grande.
- Playwright não rodou.
