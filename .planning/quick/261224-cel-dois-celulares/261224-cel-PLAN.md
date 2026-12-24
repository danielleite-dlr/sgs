# 261224-cel — Dois celulares, e o primeiro com nome

**Pedido:** "PQ O CONTRATO TEM 3 TELEFONES, O CORRETO SÃO SÓ 2. ESSE TELEFONE (OPCIONAL)
NÃO DEVERIA EXISTIR". Na pergunta de confirmação, a escolha foi **renomear para Celular 1
e tirar o Celular 3**.

## O que estava acontecendo

O campo "Telefone (opcional)" do cadastro rápido **é** o Celular 1 — grava `client.phone`,
o mesmo que o contrato imprime como "Celular 1". Só que o rótulo não dizia isso e o campo
ficava separado dos outros dois, então a ficha parecia ter três telefones soltos.

## Tarefas

1. Rótulo "Celular 1" no cadastro rápido da contratante (acompanhante segue "Telefone
   (opcional)": lá não há contrato nem numeração).
   verify: `npx vitest run src/features/bridal`
2. Celular 3 sai da ficha: formulário, diálogo de edição do contrato, tabela do PDF e tela
   de aceite público.
   verify: `npx jest --config jest.config.ts src/contracts`

## Decisões

- **A API e o cadastro de clientes ficam como estão.** `phone3` existe no banco, tem dado
  gravado e é editável na tela de Clientes; o que sai é o uso dele no contrato.
- **Celular 1 ocupa duas colunas** na tabela do PDF, como a linha do endereço, para a
  grade não ficar com um buraco onde era o terceiro número.

## Fora de escopo

- Remover `phone3` do schema, do banco ou da tela de Clientes.
