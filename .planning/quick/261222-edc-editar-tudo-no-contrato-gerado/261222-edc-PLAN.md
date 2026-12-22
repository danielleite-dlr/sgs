# 261222-edc — Editar tudo no contrato já gerado (e contrato acompanha a remarcação)

**Pedido (voz):** "Após a geração do contrato, se a pessoa que recebeu o contrato
visualizar qualquer erro que precisa que refaça o contrato ou que edite o contrato, eu
não tenho essa opção de editar data, dados, e eu preciso que essa funcionalidade de fato
exista." Escopo confirmado: data do evento + dados da contratante, "todas as informações,
desde dados inputados quanto pacote".

## Situação antes

O modal "Editar contrato" (ContractFormDialog) cobre só o que `UpdateContractInput`
aceita: pacote, itens, desconto, sinal, prazo e parcelas. Os outros dois grupos moram
fora do contrato e não têm caminho a partir dele:

- **Data/horário do evento** — ficam no `BridalGroup`; no modal são texto fixo
  (ContractFormDialog.tsx:429). Só mudam em Grupos de Noiva.
- **Dados da contratante** — ficam na ficha da cliente. Pelo contrato só existe o
  `CompleteContractorDialog`, que aparece apenas quando o gate de geração do link acusa
  falta e cobre só nome, CPF, endereço e celulares 1–2 (`contractor-fields.ts`). RG, CEP,
  e-mail e celular 3 entram no contrato renderizado (`contract-render.ts` CLIENT_SELECT)
  mas não têm campo em lugar nenhum do fluxo de contrato — por isso saem vazios no PDF.

**Bug achado no caminho:** remarcar o evento com contrato vivo deixa o contrato para
trás. `updateBridalGroup` (bridal.service.ts:748) diz em comentário que "o 04-06 recalcula
o prazo do saldo", mas não toca no contrato: `balanceDueDate` fica na data antiga e a
versão vigente — a que a noiva recebeu — continua com a data velha no texto, até alguém
abrir o contrato e salvar qualquer coisa. O recálculo só existe dentro de `updateTx`
(contracts.service.ts:1029).

## Tarefas

1. `bridal/bridal-reschedule.ts` (novo): `rescheduleGroupTx(tx, orgId, actorId, groupId,
   { eventDate?, eventTime? })` — valida, grava no grupo, zera `companionsReadyBy` quando
   o dia muda e chama `syncAssistantAfterUpdateTx`. Mesma cascata do update do grupo, em
   patch parcial, para servir aos dois chamadores.
   verify: `npx jest --config jest.config.ts src/bridal/bridal-reschedule.spec.ts`
2. `contracts.graphql`: `ContractContractorInput` (fullName, cpf, rg, address, postalCode,
   email, phone, phone2, phone3) e, em `UpdateContractInput`, `eventDate`, `eventTime` e
   `contractor`. Omitido = mantém, em todos.
   verify: `npx tsc --noEmit -p tsconfig.json` (backend)
3. `contracts.service.ts` `updateTx`: antes de calcular o prazo do saldo, aplicar
   `eventDate`/`eventTime` por `rescheduleGroupTx` e `contractor` por `updateClientTx`
   (reuso: validação de CPF/RG/CEP/telefone já está em `client-tx.ts`). Tudo na mesma
   transação e numa única nova versão; `ClientFieldError` vira UserError do contrato.
   A contratante é `pickContractor`: responsável no debutante, noiva no resto.
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-contracts-core.e2e.spec.ts`
4. Bug: `updateBridalGroup` passa a chamar `syncContractAfterRescheduleTx` quando a data
   muda com contrato editável — recalcula `balanceDueDate` a partir da data nova, gera
   nova versão e revoga os links abertos, como qualquer edição de contrato.
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-contracts-core.e2e.spec.ts`
5. Frontend `ContractFormDialog`: no modo edição, data e horário do evento viram campos e
   entra o bloco "Dados da contratante" com os nove campos, com as máscaras de
   `ClientForm` (CPF, RG, CEP, telefone). Prévia atualiza junto.
   verify: `npx vitest run src/features/bridal`
6. Tipos e gate nas duas pontas.
   verify: `npx tsc --noEmit -p tsconfig.json` em `apps/backend` e `apps/frontend`

## Decisões

- Corrigir dado gera nova versão e exige novo aceite, como já vale para qualquer edição
  ("Editar gera nova versão e exige novo aceite da noiva"). O aceite anterior foi dado
  sobre outro texto; mantê-lo apontaria para um documento que não existe mais.
- Dados da contratante continuam morando na ficha da cliente — o contrato edita a ficha,
  não guarda cópia. Snapshot de versão é que preserva o que foi aceito.

## Fora de escopo

- Remarcar os agendamentos do evento junto com a data: hoje já é trabalho do "Refazer
  agenda com IA" (261218-rfz), e não muda aqui.
- `CompleteContractorDialog` segue como está, para o caso de faltar dado antes do link.
