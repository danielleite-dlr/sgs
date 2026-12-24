# 261224-tst — Custo da suíte de testes

**Pedido (por voz, 2026-12-23):** "Eu estou achando esses testes muito demorado. A gente
tem que revisitar para ver o que dá para remover, o que de fato faz sentido, o que de fato
esse teste traz valor para a pipeline. Para não gastar um tempo desnecessário, token
desnecessário."

## Regra da revisão

Medir antes de cortar. Teste apagado não volta sozinho, e tempo de relógio gasto em
andaime (levantar ambiente, resolver import) não é tempo de teste: dá para derrubar sem
perder cobertura nenhuma.

## Tarefas

1. Medir onde vai o tempo do vitest (ambiente, coleta, execução) e separar o que é
   andaime do que é teste.
   verify: `npx vitest run` com o resumo de tempos antes e depois
2. Rodar em `node` os `.test.ts` que não tocam DOM, descobrindo quais são **empiricamente**
   (rodar e ver quem quebra), não por grep.
   verify: `npx vitest run $(find src -name '*.test.ts')` → 57 arquivos verdes
3. Avaliar `pool`, `isolate` e pré-bundle de dependências, adotando só o que não muda
   resultado.
   verify: suíte completa verde com o mesmo número de testes
4. Medir o Playwright por teste e por arquivo, e dizer onde está o tempo de verdade.
   verify: ranking a partir do log da última rodada completa
5. Medir o backend (jest) para fechar o quadro.
   verify: `npx jest --config jest.config.ts`

## Fora de escopo até haver decisão do Daniel

- Apagar qualquer teste.
- Reescrever o seed do e2e para isolar dados por worker (é o ganho maior, mas é projeto).
