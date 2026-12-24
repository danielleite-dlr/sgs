# 261224-prv — A prévia do contrato desde a abertura do formulário

**Pedido (por voz):** "A prévia do contrato não está sendo apresentada. Se, na hora que eu
abrir o modal de contrato, ele já puder aparecer, para mim é até melhor. (...) Se você
puder deixar ele sempre apresentando o contrato e conforme eu for digitando vai aparecendo
ali a prévia, melhor ainda."

## O que estava acontecendo

Nada quebrou no ajuste anterior: a prévia **sempre** exigiu cliente e data do evento. No
print, o nome estava preenchido e a data vazia — daí a frase "Informe a cliente e a data
do evento para gerar a prévia". A exigência vem do backend: `contracts.service.preview`
monta o PDF criando o contrato numa transação e desfazendo, e para isso precisa de grupo
(noiva com nome) e data.

## Tarefas

1. Montar na tela o **modelo** do contrato a partir das Configurações, com as variáveis do
   studio trocadas e a ficha da contratante como lacuna.
   verify: `npx vitest run src/features/bridal/__tests__/contract-skeleton.test.ts`
2. O painel mostra esse modelo enquanto o PDF não pode ser gerado, com a frase do que
   falta virando legenda no topo em vez de ocupar o painel inteiro.
   verify: `npx vitest run src/features/bridal/__tests__/contract-preview.test.tsx`

## Decisões

- **Modelo na tela, não PDF do servidor.** Para o backend gerar o PDF sem cliente e sem
  data seria preciso afrouxar a criação do contrato (nome vazio, data nula) no caminho que
  também cria contrato de verdade. Caro e arriscado por um documento que ainda está em
  branco.
- **Não inventar dados.** O modelo mostra as lacunas vazias, como o papel; nada de data
  falsa ou nome de exemplo que pudesse ser confundido com o contrato real.
- **A troca é automática.** Assim que houver cliente e data, o PDF real (com debounce de
  1 s, que já existia) toma o lugar do modelo.

## Fora de escopo

- Gerar o PDF do servidor sem cliente/data.
- Mexer no debounce da prévia.
