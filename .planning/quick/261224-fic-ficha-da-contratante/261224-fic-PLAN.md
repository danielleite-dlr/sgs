# 261224-fic — A ficha da contratante no formulário do contrato

**Pedido:** o Daniel colocou o token da ZapSign, criou um contrato de teste e o link de
assinatura não saiu. A tela mostrava "Para gerar o link falta: CPF, Endereço e Celular 2
da contratante" — e ele apontou o que estava por trás: **"isso ocorre porque no formulário
não tem campo solicitando essas informações"**. Depois mandou o formulário que ele usa hoje
na outra aplicação, que pede a ficha inteira: Nome, CPF, RG, E-mail, Endereço, CEP e os
três celulares.

## O defeito

Não é a integração nem o token. `missingRequiredFields` (D-09) exige CPF, endereço e
Celular 2 da contratante para gerar o link, mas o formulário de Novo contrato só oferecia
**Nome completo** e **Telefone (opcional)** para cliente nova. A pessoa criava o contrato
e só então descobria a pendência, num segundo diálogo. O caminho feliz não existia.

## Tarefas

1. `BridalNewClientInput` passa a aceitar a ficha inteira (phone2, phone3, cpf, rg, email,
   address, postalCode), todos opcionais.
   verify: `npx jest --config jest.config.ts src/bridal/bridal-clients.spec.ts`
2. `resolvePersonClientTx` grava a ficha, com CPF normalizado para dígitos e recusa de CPF
   inválido antes do insert.
   verify: mesmo comando
3. O formulário mostra os campos para quem assina — a noiva, ou o responsável na
   debutante —, reusando rótulos, máscaras e validações do diálogo "Completar dados".
   verify: `npx vitest run src/features/bridal/__tests__/contract-form.test.tsx`

## Decisões

- **Opcional, não obrigatório.** Travar "Criar contrato" obrigaria a ter CPF na mão para
  registrar um contrato que ainda vai ser fechado. O contrato nasce rascunho e a pendência
  continua visível na tela dele.
- **Reusar `CONTRACTOR_EDIT_FIELDS`** em vez de escrever campos novos: mesma ordem, mesmas
  máscaras e mesmas mensagens de erro do diálogo que já existia.
- **Na debutante a ficha vai no responsável**, que é a contratante; pedir CPF da debutante
  seria pedir documento de quem não assina.

## Fora de escopo

- Mexer na regra D-09 (tornar o Celular 2 opcional, por exemplo).
- Local do evento e endereço de atendimento, que no modelo antigo ficam no mesmo
  formulário e aqui moram no grupo.
