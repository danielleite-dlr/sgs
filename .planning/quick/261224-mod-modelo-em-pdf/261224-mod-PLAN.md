# 261224-mod — O modelo do contrato em PDF, com papel timbrado

**Pedido:** "O contrato está aparecendo mas sem o layout e sem o papel timbrado" + print do
gerador da outra aplicação: timbrado no topo e no rodapé, ficha da contratante em tabela,
Orçamento e FORMA DE PAGAMENTO em tabela, assinaturas no fim.

## O que estava acontecendo

O 261224-prv montou o modelo como **texto** na tela (`contract-skeleton.ts`), porque o PDF
do servidor exige cliente e data: `contracts.service.preview` cria o contrato numa
transação e desfaz. Texto não tem timbrado nem as tabelas — e o documento muda de cara
quando o PDF real entra.

A saída que eu tinha descartado era afrouxar a criação do contrato. Esta é outra: montar
um `ContractSnapshot` **em branco** direto das Configurações (studio, textos, timbrado),
sem banco além da leitura, e passar pelo mesmo `renderStructuredContract` do PDF de
verdade. Nada no caminho que cria contrato é tocado.

## Tarefas

1. `buildModelSnapshot` (domínio puro): snapshot em branco a partir das configurações —
   variáveis do studio trocadas, ficha da contratante e data do evento em lacuna, local e
   endereço do studio preenchidos, orçamento e parcela em branco.
   verify: `npx jest --config jest.config.ts src/contracts/domain/contract-model-snapshot.spec.ts`
2. `formatDateBR` devolve '' para data vazia/inválida, em vez de `undefined/undefined/`.
   verify: `npx jest --config jest.config.ts src/contracts/domain/contract-template.spec.ts`
3. Query `contractModelPdf(kind)`: lê as configurações e o timbrado, renderiza com o mesmo
   `ContractPdfService` e devolve base64. Mesma autorização da prévia.
   verify: `npx jest --config jest.config.ts src/contracts/acceptance/contract-model.service.spec.ts`
4. O painel passa a mostrar esse PDF no iframe enquanto não há cliente e data; o modelo em
   texto sai. A troca para a prévia real deixa de mudar a aparência do documento.
   verify: `npx vitest run src/features/bridal/__tests__/contract-preview.test.tsx`

## Decisões

- **Mesmo renderizador.** Qualquer layout feito só para o modelo divergiria do PDF real na
  primeira mudança de texto. O snapshot em branco entra no renderizador que já existe.
- **Sem transação.** O modelo não depende de contrato nenhum: só das configurações e do
  timbrado. Leitura pura, mais rápida que a prévia e sem risco de efeito colateral.
- **Lacunas em branco**, como no papel: nada de nome ou data de exemplo.
- **O modelo em texto sai** (`contract-skeleton.ts` e seu teste). Dois caminhos para o
  mesmo documento divergem; o PDF cobre o que o texto cobria.

## Fora de escopo

- Mexer na prévia real (debounce, validação, criação do contrato).
- Mudar o layout do PDF.
