# Itens adiados — fase 12.1

## E2E de contrato no limite do timeout de 30 s (encontrado no 12.1-07)

- **Specs:** `apps/e2e/tests/noivas-contrato.spec.ts` (teste 1, "grupo com noiva e 4 acompanhantes...") e `apps/e2e/tests/pacote-teste-incluso.spec.ts`.
- **Sintoma:** na suíte completa e também isolados, estouram o timeout global de 30 s em pontos diferentes a cada rodada (`page.waitForURL` após "Criar contrato", `page.goto`, `bg-detail-event-time`). `pacote-teste-incluso` passou isolado em 27,2 s e 30,0 s.
- **Evidência de que não é regressão da 12.1:** com `--timeout=120000` os 9 testes de `noivas-contrato` passam (teste 1 em 22,2 s, teste 5 em 30,3 s). A única mudança da fase no caminho do contrato é `discountAmount: '0'` no insert de `bridal-coverage.ts`. Durante as rodadas a VPS (2 núcleos) estava com load average de 8 a 9 por processos externos (`ffmpeg`, `python3`).
- **Sugestão (fora do escopo):** `test.slow()` nesses dois testes, como já foi feito em `fluxo-agendamento-comanda-pagamento.spec.ts`, ou rodar o E2E com a máquina livre.
