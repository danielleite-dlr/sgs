# 261222-cpf — Erro no próprio campo em "Dados da contratante"

**Pedido:** "pq o CPF está ficando como inválido?" → o número digitado era inválido mesmo,
mas o aviso só aparecia no painel da prévia, longe do campo. "Sim, marca o campo em
vermelho na digitação."

## Situação antes

O bloco "Dados da contratante" do modal de contrato (261222-edc) não valida nada no
cliente: manda o patch, o backend recusa em `validateClientFields` e a mensagem sobe
como erro da prévia ("CPF inválido."), em cima do PDF. A pessoa não sabe qual campo
errou, e a prévia fica travada no erro enquanto o número não for corrigido.

## Tarefas

1. `contractor-edit.ts`: `contractorFieldError(field, value)` com as mesmas regras do
   backend (`client-tx.ts`: CPF por dígito verificador, RG, CEP, celulares 2 e 3) e
   `contractorDraftErrors(draft)`. Campo vazio não é erro — vazio quer dizer "mantém".
   verify: `npx vitest run src/features/bridal/__tests__/contractor-edit.test.ts`
2. `contractorFieldFilled(field, value)`: o valor já atingiu o tamanho da máscara, então
   dá para acusar durante a digitação, sem vermelho prematuro no meio do número.
   verify: mesmo arquivo de teste
3. `ContractFormDialog`: `aria-invalid` no Input (o componente já tem
   `aria-[invalid=true]:border-error-500`) e a mensagem abaixo do campo. Aparece quando o
   campo foi desfocado ou já está completo.
   verify: `npx vitest run src/features/bridal`
4. Submit bloqueado enquanto houver erro de contratante.
   verify: mesmo comando
5. A prévia não quebra por causa do campo errado: ela continua sendo gerada com o valor
   que está na ficha, omitindo do patch só os campos com erro. O save, não — esse manda
   o patch inteiro e está bloqueado pelo item 4.
   verify: mesmo comando
6. Tipos e lint.
   verify: `npx tsc --noEmit -p tsconfig.json` e `npx eslint` no frontend

## Decisões

- **Paridade com o backend, nem mais nem menos.** O celular 1 não entra porque
  `validateClientFields` não o valida; marcar em vermelho um valor que o servidor aceita
  seria inventar regra na interface.
- **Erro só com o campo completo ou desfocado.** "Na digitação" não pode significar
  vermelho no primeiro dígito.

## Fora de escopo

- Validar e-mail (o backend não valida formato).
- Mudar a mensagem do backend no modo update ("CPF inválido." sem o "Verifique os
  números.") — mexe em outros fluxos.
