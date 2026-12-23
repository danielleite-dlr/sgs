# 261223-mas — Marcar contrato como assinado fora do sistema

**Pedido:** "hoje como a integração com ZapSign não estava pronta, tem muito contrato
ativo que não é mais rascunho que a cliente já assinou, então eu preciso conseguir
alterar o status do contrato manualmente além da alteração do contrato automático via
ZapSign."

## Situação antes

Só havia dois jeitos de um contrato virar `active`: o aceite pelo link público e, desde a
fase 16, a assinatura pela ZapSign. Contrato assinado no papel ficava preso em `draft` ou
`awaiting_acceptance`, **fora da Previsão de caixa** — ela só conta contrato ativo
(`forecast.service.ts:176`) — e sem jeito de corrigir pela tela.

## Decisão de fundo

A marcação manual **não** cria registro em `contract_acceptances`. Aquela tabela guarda a
prova de um aceite eletrônico: IP, navegador, CPF digitado, hash do texto lido. Preencher
isso com dados inventados registraria como eletrônico um aceite que aconteceu em papel.
O que o sistema grava é o que de fato houve: alguém do studio afirmou que a cliente
assinou, em tal data, e esse alguém fica identificado.

## Tarefas

1. Migration: `contracts.acceptance_source` (online | zapsign | manual),
   `manual_signature_note`, `manual_signature_by`. Backfill: quem já tinha `accepted_at`
   aceitou pelo link, então vira `online`.
   verify: `npx prisma migrate deploy`
2. Os três caminhos gravam a origem: aceite público → `online`, webhook da ZapSign →
   `zapsign`, marcação → `manual`.
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/phase4-contracts-core.e2e.spec.ts`
3. `ContractsService.markSigned`: status `active`, `acceptedAt` = data informada,
   `acceptedVersion` = versão atual (some o "aguardando aceite"), auditoria com status
   anterior. Recusa contrato cancelado, data futura e data a mais de 5 anos.
   verify: mesmo comando
4. Mutation `markContractSigned(id, signedAt, note)` com `CONTRACT_WRITE` e acesso
   `criar-contrato` — a mesma de gerar o link.
   verify: mesmo comando
5. Tela: link "A cliente já assinou fora do sistema" no card de assinatura, diálogo com
   data (padrão hoje, editável) e observação; o card passa a mostrar "Assinado fora do
   sistema em …".
   verify: `npx vitest run src/features/bridal`
6. Tipos e lint nos dois apps.

## Decisões

- **A data é perguntada, não assumida.** O uso principal é regularizar contrato antigo;
  gravar "hoje" seria registro falso.
- **Sem piso na criação do contrato.** É comum a cliente assinar no papel e o contrato só
  ser digitado dias depois. O único piso é 5 anos, contra erro de digitação no ano.
- **Qualquer status não cancelado pode ser marcado**, não só rascunho: há contrato em
  `awaiting_acceptance` com link gerado que a cliente assinou em papel.

## Fora de escopo

- Seletor de status livre (rascunho ↔ ativo ↔ qualquer coisa).
- Desfazer a marcação.
- O selo contraditório "Rascunho + Aguardando aceite" (achado à parte, não decidido).
