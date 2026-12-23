# 261223-mas — Marcar contrato como assinado fora do sistema (resumo)

**Origem:** a ZapSign só existe desde ontem. Todo contrato assinado antes disso foi
assinado no papel, e esses ficavam presos em rascunho ou aguardando aceite — e **fora da
Previsão de caixa**, que só conta contrato ativo. Não havia como corrigir pela tela.

## A decisão que mandou no desenho

A marcação manual **não** cria registro em `contract_acceptances`. Aquela tabela é a prova
de um aceite eletrônico: IP, navegador, CPF digitado, hash do texto que a pessoa leu.
Preencher esses campos com valores inventados registraria como eletrônico um aceite que
aconteceu em papel — e é justamente esse registro que seria usado numa discussão.

O que fica gravado é o que de fato houve: alguém do studio afirmou que a cliente assinou,
em tal data, e esse alguém está identificado (`manual_signature_by`).

## O que mudou

**Migration `20261223120000_contract_manual_signature`** — `contracts` ganha
`acceptance_source` (online | zapsign | manual), `manual_signature_note` e
`manual_signature_by`. Backfill: contrato com `accepted_at` anterior a esta coluna aceitou
pelo link público, então vira `online`.

**Os três caminhos agora dizem de onde veio o aceite**: `contract-acceptance.service.ts`
grava `online`, `zapsign-webhook.service.ts` grava `zapsign`, e a marcação grava `manual`.

**`ContractsService.markSigned`** — deixa o contrato `active`, com `acceptedAt` na data
informada e `acceptedVersion` = versão atual (o que também apaga o "aguardando aceite").
Recusa contrato cancelado, data no futuro e data a mais de 5 anos. Auditoria
`contract.mark_signed` guarda o status anterior.

**Mutation `markContractSigned(id, signedAt, note)`** — permissão `contract.write` e
acesso `criar-contrato`: as mesmas de gerar o link. Quem pode mandar a cliente assinar
pode registrar que ela assinou.

**Tela** — no card de assinatura, o link "A cliente já assinou fora do sistema" abre um
diálogo com a data (começa em hoje, mas é editável) e uma observação opcional. Marcado, o
card passa a dizer "Assinado fora do sistema em …" com a observação, e não oferece marcar
de novo.

## Decisões

- **A data é perguntada, não assumida.** O uso principal é regularizar contrato de
  semanas atrás; gravar "hoje" seria registro falso.
- **Sem piso na data de criação do contrato.** A primeira versão recusava data anterior à
  criação, e o teste mostrou que isso bloqueia um caso real: a cliente assina no papel e o
  contrato só é digitado dias depois. Ficou só o piso de 5 anos, contra erro no ano.
- **Qualquer status não cancelado pode ser marcado.** Há contrato em `awaiting_acceptance`
  com link gerado que a cliente acabou assinando em papel.

## Verificação

- `phase4-contracts-core`: **48 testes**, 7 novos — data informada é a gravada; nenhuma
  prova eletrônica criada mas `manual_signature_by` preenchido; data futura e data
  absurda recusadas; contrato cancelado recusado; data anterior à criação aceita.
- `contract-detail.test.tsx`: **17 testes**, 2 novos — o diálogo manda a data digitada (a
  mutation só casa se a data bater) e o card muda de texto depois de marcado.
- Backend 1108 unitários; `phase16-zapsign` + `phase13-public` 17/17. `tsc` e `eslint`
  verdes nos dois apps.

## O que não entrou

- Seletor de status livre, e desfazer a marcação.
- O selo contraditório "Rascunho + Aguardando aceite" no topo do contrato: achado durante
  a conversa, ainda não decidido com o Daniel.
