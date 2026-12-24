# 261224-mod — SUMMARY

**Pedido:** "O contrato está aparecendo mas sem o layout e sem o papel timbrado", com o
print do gerador da outra aplicação como referência do que se espera ver.

## O que mudou

O modelo que o painel mostra antes da prévia deixou de ser texto na tela e passou a ser o
**mesmo PDF do contrato de verdade**: papel timbrado em todas as páginas, ficha da
contratante em tabela, Orçamento, FORMA DE PAGAMENTO, cláusulas na página 2, local e data,
linhas de assinatura e o quadro de aviso ("MODELO — preencha o formulário para ver a
prévia com os dados").

### Backend

- `domain/contract-model-snapshot.ts` (novo): `buildModelSnapshot` monta um
  `ContractSnapshot` em branco a partir das Configurações — variáveis do studio trocadas
  (as mesmas do contrato real, `estadoPorUf` incluído), ficha da contratante e data do
  evento em lacuna, Local e Endereço do atendimento já com o studio, pacote e sinal em
  branco. Função pura.
- `domain/contract-template.ts`: `formatDateBR` devolve `''` fora do formato
  `YYYY-MM-DD`, em vez de `undefined/undefined/`. É o que deixa a data ficar em branco no
  modelo; nenhum snapshot gravado tem data inválida, então nada mais muda.
- `acceptance/contract-model.service.ts` (novo): lê as Configurações e o papel timbrado e
  devolve snapshot + timbrado + nome da org. **Sem transação de escrita** — diferente da
  prévia, que cria o contrato e desfaz.
- `acceptance/contract-preview.resolver.ts`: query `contractModelPdf(kind)`, mesma
  autorização da prévia (`@RequireAccess('criar-contrato')` + `CONTRACT_WRITE`), mesmo
  `ContractPdfService`.
- SDL em `graphql/schema/contract-documents.graphql`; provider no
  `ContractAcceptanceModule`.

### Frontend

- `lib/use-contract-model-pdf.ts` (novo): busca o PDF em branco por tipo de evento e
  guarda o blob enquanto o formulário está aberto — alternar noiva/debutante não refaz a
  chamada, e digitar não regera nada.
- `ContractPreviewPanel`: sem cliente e data, o painel mostra esse PDF num iframe
  (`contract-preview-model`), com a frase do que falta como legenda no topo.
- `ContractFormDialog`: liga o hook (`isLg && !previewInput`); a prop `settings`, que
  existia só para o modelo em texto, saiu.
- Removidos: `lib/contract-skeleton.ts` e `__tests__/contract-skeleton.test.ts`.

## Decisões

- **Mesmo renderizador, não um layout paralelo.** Um HTML parecido com o PDF divergiria na
  primeira mudança de texto nas Configurações.
- **Leitura pura.** O modelo não depende de contrato nenhum; nada de transação desfeita.
- **Lacunas em branco.** Nada de nome ou data de exemplo que pudessem ser confundidos com
  dado real. O orçamento mostra R$ 0,00 porque o total é zero mesmo.

## Verificação

- `contract-model-snapshot.spec.ts` 5/5 · `contract-template.spec.ts` (+1 caso) ·
  `contract-pdf.service.spec.ts` 10/10, incluindo o modelo em branco renderizado com o
  timbrado e sem `undefined`.
- Backend inteiro: **94 arquivos / 1119 testes** em 47 s.
- `contract-preview.test.tsx` **9/9** (dois casos novos: a troca modelo → prévia e o tipo
  pedido para a debutante). `vitest related`: **26 arquivos / 279 testes**.
- Playwright `contrato-previa` (+1 caso novo) e `noivas-contrato`.
- `tsc` e `eslint` limpos no backend, no frontend e no e2e.
- Amostra do PDF conferida à vista contra o print que o usuário mandou.

## O que não entrou

- Mexer na prévia real (debounce, validação, criação do contrato numa transação).
- Mudar o layout do PDF — inclusive o `R$ 0,00` da linha do pacote.
- Modelo no celular: lá o painel não existe, continua o botão "Ver prévia".
