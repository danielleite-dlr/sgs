# 261224-fic — A ficha da contratante no formulário do contrato

## O que mudou

**Backend**

- `src/graphql/schema/bridal.graphql`: `BridalNewClientInput` passou de `fullName` +
  `phone` para a ficha inteira — `phone2`, `phone3`, `cpf`, `rg`, `email`, `address`,
  `postalCode` —, todos opcionais.
- `src/bridal/bridal-clients.ts`: `resolvePersonClientTx` grava a ficha. CPF passa por
  `validateCpf` e é guardado com `normalizeCpf` (só dígitos, como no resto do sistema);
  os demais campos vão aparados, com o limite da coluna conferido e o erro apontando o
  campo (`newClient.phone2`, por exemplo). Branco vira `null`, não string vazia.
- `src/bridal/bridal-clients.spec.ts` (novo): 4 casos — ficha completa, branco virando
  null, CPF inválido recusado antes do insert, e valor acima do limite da coluna.

**Frontend**

- `lib/person-draft.ts`: `PersonDraft` ganhou `contractorExtra`, a ficha menos nome e
  Celular 1 (que o cadastro rápido já pedia). `buildPersonInput` envia só o que foi
  preenchido, com o CPF em dígitos.
- `components/BridalPersonFields.tsx`: nova prop `contractorFields`. Ligada, renderiza os
  sete campos a partir de `CONTRACTOR_EDIT_FIELDS` — mesma ordem, mesmas máscaras
  (`maskContractorValue`) e mesmas mensagens (`contractorFieldError`) do diálogo
  "Completar dados da contratante". Abaixo deles, uma linha dizendo que CPF, endereço e
  Celular 2 são o que destrava o link e que dá para completar depois.
- `components/NewContractEventFields.tsx`: a prop vai para a noiva, ou para o responsável
  quando é debutante.
- `api/bridal.api.ts`: tipo de `newClient` ampliado.

## Por que isso existia

A regra D-09 (`contract-required-fields.ts`) sempre exigiu CPF, endereço e Celular 2 da
contratante para gerar o link de assinatura, e o contrato imprime esses campos na tabela
da contratante. Mas o formulário de criação nunca os pediu: oferecia nome e telefone. O
sistema cobrava na saída um dado que não pedia na entrada.

## Decisões

- **Continuam opcionais.** Travar a criação obrigaria a ter o CPF em mãos para registrar
  um contrato que ainda vai ser fechado. O contrato nasce rascunho e a pendência segue
  visível na tela dele, com o diálogo de completar dados no lugar de sempre.
- **Reuso em vez de campos novos.** Rótulos, ordem, máscaras e validação saem do mesmo
  módulo do diálogo; o CPF já avisa o dígito errado enquanto se digita.
- **Debutante: a ficha é do responsável.** É quem assina.

## Verificação

- `npx vitest run src/features/bridal/__tests__/contract-form.test.tsx` → **22/22**
  (3 novos: ficha enviada no `newClient`, campo em branco não enviado + CPF inválido
  avisado, e a ficha indo para o responsável na debutante)
- `npx jest --config jest.config.ts src/bridal/bridal-clients.spec.ts` → **4/4**
- `npx playwright test tests/noivas-contrato.spec.ts tests/contrato-pela-noiva.spec.ts`
  → **12/12** em 4,1 min
- `tsc` e `eslint` limpos nos dois apps

## O que não entrou

- Mexer na D-09. Se o **Celular 2 obrigatório** atrapalhar na prática, é uma linha em
  `contract-required-fields.ts:60` — mas muda o que o contrato cobra, então fica para
  decisão do Daniel.
- Local do evento e endereço de atendimento no mesmo formulário (no SGS moram no grupo).
