---
quick_id: 261201-cib
mode: quick
---
# Quick 261201-cib: Pipeline — ficha do lead em painel lateral

**Goal:** No Pipeline comercial, clicar num card abre a ficha do lead num painel lateral (Sheet à direita, estilo Atimos CRM) em vez de navegar para `/comercial/leads/:id`.

## Task 1 — Extrair `LeadDetailPanel`
- files: `apps/frontend/src/features/commercial/components/LeadDetailPanel.tsx`, `pages/LeadDetailPage.tsx`
- action: mover o conteúdo de LeadDetailPage (dados, negócios, interações, diálogos) para um componente com `variant: 'page' | 'sheet'`. Em `sheet`: cabeçalho compacto com `SheetTitle`, telefone, link "Abrir página completa", ações editar/excluir. Aba Lembretes lista inline (CommercialRemindersQuery, leadId, pendentes + concluídos) com concluir/reabrir e botão "Novo lembrete" (ReminderFormDialog). Ganhar/perder usam callbacks `onWin/onLose` quando fornecidos (senão links atuais). `onChanged`/`onDeleted` para o pai.
- verify: `lead-detail.test.tsx` passa; tsc ok.

## Task 2 — Abrir no painel a partir do Pipeline
- files: `PipelinePage.tsx`, `PipelineBoard.tsx`, `StageColumn.tsx`, `DealCard.tsx`
- action: card dispara `onOpen(deal)` (botão, não Link). PipelinePage guarda `?lead=ID` na URL e renderiza `<Sheet>` largo (`sm:max-w-xl`, rolagem) com `LeadDetailPanel variant="sheet"`. Ganhar/perder abrem os diálogos existentes; alterações fazem refetch do quadro; excluir fecha o painel.
- verify: `pipeline-board.test.tsx` + novo teste "clicar no card abre o painel"; tsc + lint.
