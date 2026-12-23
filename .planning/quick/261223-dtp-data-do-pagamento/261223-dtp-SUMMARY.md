# 261223-dtp — Datar o pagamento do contrato (resumo)

**Origem:** print do CT-2026-016, saldo de R$ 1.850,00 vencido há 35 dias, com o pedido de
"datar o pagamento caso tenha sido data passadas". Mesmo cenário do 261223-mas e do
261223-lot: o studio está regularizando o que aconteceu antes de o sistema existir.

## Por que não era cosmético

`recordContractPaymentsTx` gravava `paidAt: now` e mandava o mesmo `now` como
`occurredAt` do lançamento no caixa. O Financeiro e a Previsão leem o caixa por
`occurred_at` — então lançar hoje um Pix recebido em 12/11 errava **dois** meses de uma
vez: inflava dezembro e deixava novembro a menos. A data não é um rótulo do registro, é
por onde o dinheiro é contado.

## O que mudou

**`domain/backdate.ts`** — a regra das datas que a pessoa digita para um fato passado, num
lugar só: passado é aceito de propósito (e sem piso na criação do registro, porque a
cliente paga ou assina antes de o sistema ficar sabendo), futuro é recusado, e mais de 5
anos atrás é recusado como erro de digitação no ano. A validação da assinatura fora do
sistema passou a usar essa mesma regra, em vez de manter a sua cópia.

**`recordContractPaymentsTx`** aceita `paidAt` opcional. A data vai para o pagamento **e**
para o `occurredAt` do caixa; sem data, segue `now` com a hora de verdade. A auditoria
guarda a data usada e se o lançamento foi retroativo.

**`RecordContractPaymentInput.paidAt`** no schema, opcional.

**Diálogo de pagamento** — campo "Data do pagamento" começando em hoje. Em data passada,
aparece "Lançamento retroativo: o valor entra no caixa de 12/11/2026, não no de hoje"; com
a data incompleta, o botão trava.

## Decisões

- **Hoje não manda data.** O `paidAt` só entra no input quando a data difere de hoje,
  então o pagamento do dia continua guardando a hora real em vez de virar meio-dia local.
  Data passada vira meio-dia, para não trocar de dia ao converter para UTC.
- **O caixa acompanha a data do pagamento.** É o ponto da mudança: gravar só no
  `contract_payments` deixaria o Financeiro igualmente errado.
- **A regra saiu de dentro da assinatura.** Eram as mesmas três condições; duas cópias
  divergiriam no primeiro ajuste de limite.

## Verificação

- `phase4-contract-payments`: **14 testes**, 4 novos — data informada gravada no pagamento
  e no caixa; R$ 2.400 datados de 30 dias atrás aparecem no `financialSummary` daquela
  janela e **R$ 0,00** na de hoje; sem data o pagamento continua sendo de agora; futuro e
  data absurda recusados sem lançar nada.
- `contract-detail.test.tsx`: **20 testes**, 3 novos — data passada vai no input com o
  aviso; hoje não manda `paidAt`; data incompleta trava o botão.
- Seis suítes de integração que tocam pagamento (contrato, cancelamento, comanda,
  comercial): **88 testes**. Backend **1108** unitários. Frontend **213 arquivos, 1615
  testes**. `tsc` e `eslint` verdes nos dois apps.

## O que não entrou

- Datar estorno e devolução.
- Editar a data de um pagamento já lançado.
