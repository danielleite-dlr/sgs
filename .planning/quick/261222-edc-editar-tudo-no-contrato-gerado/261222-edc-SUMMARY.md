# 261222-edc — Editar tudo no contrato já gerado (SUMMARY)

## O que mudou

**Modal "Editar contrato" passa a abrir o contrato inteiro.** Além de pacote, itens,
desconto, sinal, prazo e parcelas, agora edita:

- **Data e horário do evento**, com aviso de que os atendimentos já agendados ficam no
  dia antigo (refazer a agenda segue sendo pelo grupo).
- **Dados da contratante**: nome, CPF, RG, endereço, CEP, e-mail e os três celulares —
  os nove campos que entram no contrato renderizado. Antes, RG, CEP, e-mail e celular 3
  não tinham campo em lugar nenhum do fluxo de contrato e saíam vazios no PDF.
- **Pacote**, que na edição estava `disabled` no frontend embora o backend já aceitasse
  a troca (e já houvesse teste cobrindo isso).

Tudo numa transação só e numa única nova versão: a correção e o contrato novo nunca saem
de passo. A prévia ao vivo mostra os campos corrigidos antes de salvar.

**Bug corrigido:** remarcar o evento em Grupos de Noiva deixava o contrato vivo para trás
— `balance_due_date` continuava contado da data antiga e a versão vigente, a que a noiva
recebeu, seguia com a data velha no texto, até alguém abrir o contrato e salvar qualquer
coisa. O comentário em `updateBridalGroup` prometia que a fase 04-06 recalculava o prazo;
esse recálculo só existia dentro do `updateTx`.

## Decisões

- **Novo aceite.** Corrigir dado gera nova versão, revoga os links abertos e devolve o
  contrato a `awaiting_acceptance` — a mesma regra que o modal já anunciava. O aceite
  anterior foi dado sobre outro texto; mantê-lo apontaria para um documento que não
  existe mais. Vale também para a remarcação feita pelo grupo.
- **A ficha é a fonte.** Os dados da contratante continuam morando na cliente; o contrato
  edita a ficha e lê de lá. Quem preserva o que foi aceito é o snapshot da versão.
- **Nome não se apaga.** Campo vazio limpa o valor, menos `fullName`: vazio volta a ser
  "mantém", porque o contrato não funciona sem ele e o engano custaria caro.
- **"Pronta até" anda junto.** `readyBy` e `companionsReadyBy` têm de cair no dia do
  evento. Em vez de zerar e perder o horário combinado, os dois andam o mesmo número de
  dias: "pronta às 14h" continua às 14h na data nova.
- **Só o que mudou viaja.** O formulário compara com o que carregou e manda apenas os
  campos alterados, para uma edição de valores não tocar na ficha nem remarcar nada.

## Arquivos

- `bridal/bridal-reschedule.ts` (novo): remarcação em patch parcial, com a cascata.
- `contracts/contract-reschedule-sync.ts` (novo): o contrato acompanhando a remarcação
  feita pelo grupo. `refreshContractVersionTx` compara o sha, então não cria versão à toa.
- `contracts.service.ts`: `updateTx` aplica ficha e remarcação antes do prazo do saldo;
  `ClientFieldError` vira erro do contrato com `field: contractor.<campo>`.
- `contracts.graphql` / `contract-documents.graphql`: `ContractContractorInput`, mais
  `eventDate`, `eventTime` e `contractor` no update e na prévia.
- `bridal.service.ts`: chama o sync quando a data muda.
- Frontend: `lib/contractor-edit.ts` (novo), `ContractFormDialog`, `contract-preview.ts`,
  `contracts.api.ts` (`eventTime` no grupo).

## Verificação

- `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-contracts-core.e2e.spec.ts`
  — 41 testes, 7 novos (ficha, CPF inválido sem gravar, omitido/vazio/nome, remarcação
  pelo contrato, "pronta até" junto, data inválida, e o bug da remarcação pelo grupo).
- `phase41-contract-preview` + `phase41-contract-version`: 56 no total, verdes.
- `phase4-bridal-group`, `phase4-bridal-schedule`, `phase11-assistant-scheduling`: 36, verdes.
- `npx vitest run src/features/bridal`: 198 testes, 5 novos em
  `contract-form-editar-dados.test.tsx`.
- `npx tsc --noEmit` nas duas pontas; documentos do frontend validados contra o SDL com
  o graphql-codegen (o job `frontend-codegen` do CI roda contra o backend no ar).

## O que não entrou

- Remarcar os agendamentos do evento junto com a data: segue sendo o "Refazer agenda com
  IA" (261218-rfz). O modal avisa.
- `CompleteContractorDialog` ficou como está, para o caso de faltar dado antes do link.
- Verificação na tela com a usuária (staging).
