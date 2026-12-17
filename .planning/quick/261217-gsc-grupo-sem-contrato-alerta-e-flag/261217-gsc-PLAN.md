# 261217-gsc — Alerta de grupo sem contrato, com dispensa por grupo

**Pedido:** ao entender o fluxo da noiva (contrato → agenda), ficou claro que grupo sem
contrato é invisível. Vigiar isso, com uma saída por grupo para o contrato de papel
(cliente que já tinha contrato antes do sistema) e para o evento que nunca terá contrato.
Decidido com o Daniel: a dispensa é **por grupo**, não configuração da org.

## Situação antes
O grupo (`BridalGroup`) é o evento e nasce antes do contrato de propósito: o módulo
`contratos` depende de `eventos` (`module-catalog.ts:143`), `Contract.bridalGroupId` é
NOT NULL, e cancelar/refazer contrato preserva agenda, cronograma e comandas do grupo.
Isso está certo e não muda neste quick.

O que falta é vigilância. Os sete `ALERT_KINDS` (`alert-candidates.ts:4`) são todos
dirigidos por contrato — o loop só olha contratos em `awaiting_acceptance`/`active` — então
grupo sem contrato nenhum não gera alerta nenhum. E `confirmBridalTimeline` não olha
contrato: confirma o cronograma e põe make e penteado da noiva na agenda; na tela,
`contractStatus` é só legenda. Dá para ter o evento inteiro na agenda, no dia, sem
contrato e sem sinal, sem que nada reclame.

O serviço de alertas já carrega os grupos ativos com evento futuro
(`contract-alerts.service.ts:146`, hoje só para o sinal de acompanhante) e o e-mail de
resumo já manda `entityType: 'bridal_group'` para `/noivas/:id` — então o encanamento
de notificação, dedupe, auto-resolução e e-mail não muda.

## Tarefas

1. **Banco**: migração `20261217120000_group_without_contract` + schema Prisma.
   `bridal_groups`: `contract_not_required boolean NOT NULL DEFAULT false` e
   `contract_not_required_reason varchar(120)` (motivo livre: "contrato em papel de
   03/2025", "debutante só make"). `contract_settings`:
   `alert_group_without_contract_days integer NOT NULL DEFAULT 30`.
   verify: `npx prisma validate` e `npx prisma migrate dev` no Postgres de dev

2. **Configurações**: `alertGroupWithoutContractDays` em `contract-settings.service.ts`
   (tipos, `DEFAULTS` = 30, colunas do `SELECT` em `loadRow`, `checkInt` no update,
   retorno de `viewFromRow`/`getEffective`) e em `contracts.graphql`
   (`ContractSettings` + `UpdateContractSettingsInput`).
   verify: `npx jest --config jest.config.ts src/contracts/contract-settings` e
   `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-alerts-boot.e2e.spec.ts`

3. **Alerta**: `alert-candidates.ts` ganha o kind `bridal_group_without_contract` em
   `ALERT_KINDS`, a entrada `AlertGroupInput` (`groupId`, `groupName`, `eventDate`,
   `hasContract`, `contractNotRequired`, `hasAppointments`) e o bloco de montagem:
   pula quem tem contrato não cancelado, quem está dispensado e quem está fora da
   janela (`d < 0 || d > settings.groupWithoutContractDays`), igual ao sinal de
   acompanhante. `entityType: 'bridal_group'`, `state` = data do evento, mensagem
   dizendo se o evento já tem atendimentos na agenda ("evento em 12/01/2027, 4
   atendimentos já agendados, sem contrato").
   verify: `npx jest --config jest.config.ts src/contracts/alerts/alert-candidates.spec.ts`

4. **Serviço de alertas**: `contract-alerts.service.ts` reaproveita a query de grupos já
   existente — acrescenta `contractNotRequired` ao `select`, um `contracts: { where: { status: { not: 'cancelled' } }, select: { id: true } }`
   e conta os agendamentos que já tem — e monta `groups: AlertGroupInput[]` ao lado de
   `companions`. A regra de Contratos desligado (D-22) continua valendo: org sem o
   módulo não roda nada, que é o certo aqui (grupo sem contrato é o normal dela).
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-contract-alerts.e2e.spec.ts`

5. **Grupo (API)**: `contractNotRequired`/`contractNotRequiredReason` em
   `BridalGroup` e `BridalGroupFieldsInput` (`bridal.graphql`), no
   `BridalGroupFieldsDto`/validação de `bridal.service.ts` (motivo some quando a flag
   cai; omitido no update = mantém, como os outros campos) e em `bridal-serialize.ts`.
   `createContract` **limpa a flag** do grupo: contrato no sistema e dispensa de contrato
   não convivem.
   verify: `npx jest --config jest.config.ts src/bridal` e
   `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-bridal-group.e2e.spec.ts`

6. **Frontend**: campo "Contrato fora do sistema" no `BridalGroupFormDialog` (com o
   motivo aparecendo marcado), legenda na `BridalGroupDetailPage` ao lado da de
   contrato ("Sem contrato" quando não há nenhum; "Contrato fora do sistema — <motivo>"
   quando dispensado), mesma marca na lista da `BridalGroupsPage`, e o novo campo de dias
   na `ContractSettingsTab`. Tipos em `bridal.api.ts`.
   verify: `npx vitest run src/features/bridal` e `npx tsc --noEmit -p tsconfig.json`

7. **Tipos nas duas pontas**.
   verify: `npx tsc --noEmit -p tsconfig.json` em `apps/backend` e `apps/frontend`

## Decisões
- **Dispensa por grupo, não por org.** Uma chave na organização desligaria a vigilância
  para todo mundo; a exceção é do evento (contrato de papel, debutante avulsa), não da casa.
- **Janela de 30 dias por padrão**, configurável como os outros alertas: avisar na
  véspera é tarde, avisar um ano antes é ruído.
- **Não bloquear o cronograma nem a agenda.** O produto permite evento sem contrato de
  propósito (módulo `contratos` opcional); o conserto é vigiar, não travar.
- **Sem kind novo no banco**: `notifications.kind` não tem constraint e o front monta o
  texto do `payload`, então o alerta novo entra sem migração de enum nem rótulo de tela.

## Fora de escopo
- Rebaixar "Novo grupo" a ação secundária na `/noivas` (a terceira sugestão da conversa):
  é mudança de hierarquia visual, vale um quick próprio.
- Push no celular para este alerta: por ora só sino + e-mail de resumo, como os demais.
- Campo de origem do grupo (`comercial | contrato | manual | migracao`): mais amplo que o
  problema; a flag resolve o caso do contrato antigo.
- Backfill: grupos existentes nascem com a flag falsa e vão alertar se estiverem na janela.
  É o efeito desejado — a lista do primeiro dia é exatamente o passivo que ninguém via.
