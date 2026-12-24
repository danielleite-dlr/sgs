# 261224-prv — A prévia do contrato desde a abertura do formulário

## O que mudou

**`apps/frontend/src/features/bridal/lib/contract-skeleton.ts`** (novo)

`buildContractSkeleton(settings, kind)` monta o texto do contrato a partir das
Configurações: título, abertura, "Das partes", observação dos testes e cláusulas, com as
variáveis conhecidas já trocadas — `{{studio_nome}}`, `{{studio_cnpj}}`,
`{{studio_endereco}}`, `{{studio_representante}}`, `{{studio_representante_rg}}`,
`{{cidade_foro}}`, `{{uf_foro}}`, `{{prazo_restante_dias}}`,
`{{prazo_desistencia_dias}}` e `{{tipo_cliente}}`, este último seguindo Noiva ou
Debutante. A tabela da contratante entra como lacuna (Contratante, Endereço, CEP, CPF,
RG, E-mail, Celulares 1 a 3, Data e Horário), que é justamente o que o formulário ao lado
está preenchendo.

**`components/ContractPreviewPanel.tsx`**

Nova prop `skeleton`. Sem cliente e data, em vez de o painel inteiro virar uma frase, a
frase vira legenda no topo e o modelo aparece abaixo, no `ContractTextView` — o mesmo
renderizador do texto do contrato usado no aceite.

**`components/ContractFormDialog.tsx`**

As configurações, que o diálogo já carregava, passam para o formulário, e o modelo é
memoizado por configurações + tipo de evento.

## Sobre a suspeita de regressão

O ajuste anterior (261224-fic) não quebrou a prévia: ela sempre exigiu cliente **e** data.
No print, o nome estava preenchido e a data vazia. A exigência é do backend —
`contracts.service.preview` gera o PDF criando o contrato numa transação e desfazendo, e
isso precisa de grupo com noiva nomeada e data do evento. O que mudou agora é que a espera
deixou de ser uma tela vazia.

## Decisões

- **Modelo na tela, não PDF do servidor.** Fazer o backend gerar PDF sem cliente e sem
  data exigiria afrouxar a criação do contrato (nome vazio, data nula) no mesmo caminho
  que cria contrato de verdade — caro e arriscado por um documento ainda em branco.
- **Sem dados inventados.** Lacunas vazias, como no papel; nada de data de exemplo que
  pudesse ser lida como real.
- **Troca automática.** Com cliente e data, o PDF real entra no lugar pelo debounce de
  1 s que já existia.

## Verificação

- `npx vitest run src/features/bridal/__tests__/contract-skeleton.test.ts` → **4/4**
- `npx vitest run src/features/bridal/__tests__/contract-preview.test.tsx` → **7/7**
  (1 novo: o modelo aparece sem nenhuma chamada ao servidor e sem `{{` sobrando)
- `npx vitest run src/features/bridal` → **28 arquivos, 252 testes**
- `npx playwright test tests/contrato-previa.spec.ts tests/noivas-contrato.spec.ts` → **11/11** em 4,4 min
- `tsc` e `eslint` limpos

## O que não entrou

- Gerar o PDF do servidor sem cliente e data.
- Mexer no debounce de 1 s.
