# 261222-cpf — Erro no próprio campo em "Dados da contratante" (resumo)

**Origem:** "pq o CPF está ficando como inválido?". O número digitado (473.444.578-18)
era inválido mesmo — os dígitos verificadores corretos são **81**, foram digitados
invertidos. O sistema acertou; quem errou foi o aviso, que aparecia só no painel da
prévia, em cima do PDF, sem dizer qual campo tinha o problema.

## O que mudou

**`contractor-edit.ts`** — `contractorFieldError`, `contractorDraftErrors` e
`contractorFieldFilled`. As regras são as mesmas de `client-tx.ts: validateClientFields`:
CPF por dígito verificador, RG, CEP e celulares 2 e 3. `contractorPatch` ganhou um
terceiro parâmetro `skip`.

**`ContractFormDialog`** — o campo recebe `aria-invalid` (o `Input` já traz
`aria-[invalid=true]:border-error-500`) e a mensagem abaixo, com
`data-testid="contractor-<campo>-error"`. O erro aparece quando o valor já está completo
— 11 dígitos no CPF — ou quando a pessoa sai do campo, nunca no primeiro dígito. O salvar
fica bloqueado enquanto houver erro, e `submit()` tem a mesma guarda, para o bloqueio não
depender só do botão desabilitado.

A prévia continua sendo gerada: o campo inválido sai do patch (`skip`), e ela usa o valor
que já está na ficha, em vez de falhar a cada tecla. O salvar não usa `skip` — manda o
patch inteiro, e está bloqueado.

## Decisões

- **Paridade com o backend, nem mais nem menos.** Celular 1, e-mail, nome e endereço
  ficam de fora porque `validateClientFields` não valida o formato deles; marcar em
  vermelho um valor que o servidor aceita seria inventar regra na interface.
- **"Na digitação" não é no primeiro dígito.** Daí `contractorFieldFilled`: CPF a partir
  de 11 dígitos, CEP de 8, celulares de 10. O que não tem tamanho fixo (RG) só acusa no
  blur.

## Verificação

- `contractor-edit.test.ts` (novo): **9 testes** — inclusive o CPF real do relato e o
  `skip` do patch.
- `contract-form-editar-dados.test.tsx`: **4 testes novos** (vermelho + salvar bloqueado;
  CPF pela metade não acusa; blur acusa CEP incompleto; corrigido, o erro some e o salvar
  manda o CPF sem máscara).
- Suíte `src/features/bridal`: **25 arquivos, 211 testes**. `tsc --noEmit` e `eslint`
  verdes.

## O que não entrou

- Validar e-mail (o backend não valida formato).
- Unificar a mensagem do backend no modo update ("CPF inválido." sem o "Verifique os
  números.") — mexe em outros fluxos.
