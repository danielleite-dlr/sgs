# Quick 261201-d1p — Summary

**Commit:** 4dad5e1

## Feito (frontend)
- `lib/pipeline.ts`: filtros, métricas, períodos, inatividade, desconto %/R$, estado/selo de lembrete, hora local, entradas do Registro.
- `components/pipeline/` (PipelineMetrics, PillGroup/DateRangeInputs), `DealCard`, `StageColumn`, `PipelineBoard` (DragOverlay, rolagem).
- `components/deal-sheet/` (DealSheet, DealInfoTab, DealRecordTab, DealReminders, ContactLogSections, use-lead-reminders).
- `PipelinePage` reescrita; `?negocio=ID` abre o painel; `&acao=` mantém o comportamento antigo.
- Removido o modo "sheet" da `LeadDetailPanel` (sem uso).

## Correções em relação ao Atimos
- Trocar etapa para ganho/perda pelo painel passa pelos diálogos.
- "Salvo" só quando gravou; botão desabilitado sem mudanças.
- Desconto gravado (discountAmount) e validado (% ≤ 100, R$ ≤ preço).
- Edição de lembrete em hora local; data do evento pode ser apagada.
- Responsável só editável por gestores; ESC no telefone não fecha o painel.

## Fora (precisa de backend — próxima etapa)
- Histórico automático (etapa movida, responsável trocado, dados alterados).
- Cadência automática de follow-up (1, 2, 4, 7, 14 dias).
- Bloco "Ação necessária / verificação de disponibilidade" (etapa fixa do Atimos) e edição da data real de fechamento (no SGS vem do contrato).

## Verificação
- vitest commercial: 16 arquivos, 83 testes (novos: pipeline-lib, filtros, painel, etapa→ganho).
- tsc, eslint, vite build: ok. Não verificado no navegador.
