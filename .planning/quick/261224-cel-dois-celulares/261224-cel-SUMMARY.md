# 261224-cel — SUMMARY

## O que mudou

- `BridalPersonFields.tsx`: no cadastro rápido da contratante o campo passa a se chamar
  **Celular 1** (é o `client.phone`, o mesmo que o contrato imprime). Para acompanhante
  segue "Telefone (opcional)": ali não há contrato nem numeração.
- `contractor-edit.ts`: `phone3` sai do tipo, da lista de campos, das máscaras e das
  validações — some do diálogo de edição do contrato e do cadastro rápido.
- `contract-layout.ts`: a linha de celulares da tabela passa a ter duas células, com o
  Celular 1 ocupando duas colunas, como a linha do endereço.
- `public/ContractDocument.tsx`: a tela de aceite também mostra só dois celulares.

## Decisões

- `phone3` continua no banco, no schema e na tela de Clientes: há dado gravado e o pedido
  era sobre o contrato.

## Verificação

- `npx vitest run src/features/bridal` **27 arquivos / 250 testes**.
- `src/contracts` **189 testes**; backend inteiro **1124**.
- Playwright `noivas-contrato` + `debutante-contrato` **11/11**.
- Amostra do PDF conferida: Celular 1 e Celular 2, ambos formatados.
