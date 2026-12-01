# Quick 261201-cib — Summary

**Commit:** 9e6f74e

## O que mudou
- `components/LeadDetailPanel.tsx` (novo): ficha do lead reutilizável, `variant: 'page' | 'sheet'`. No painel: cabeçalho compacto (avatar, nome, telefone), editar/excluir, link "Abrir página completa". Aba Lembretes lista inline os pendentes + concluídos do lead, com concluir/reabrir e "Novo lembrete".
- `pages/LeadDetailPage.tsx`: agora só envolve o `LeadDetailPanel` (rota `/comercial/leads/:id` igual).
- `pages/PipelinePage.tsx`: `Sheet` à direita (`sm:max-w-xl`, rolagem) controlado por `?lead=ID`; ganhar/perder abrem os diálogos do próprio Pipeline; alterações recarregam quadro e ficha; excluir fecha o painel. Limpeza de `negocio/acao` não apaga mais os outros parâmetros.
- `DealCard` / `StageColumn` / `PipelineBoard`: card chama `onOpen` (botão no nome + clique na área do card) em vez de `Link`; clique logo após arrastar é ignorado.

## Verificação
- `vitest run src/features/commercial`: 15 arquivos, 72 testes passando (1 novo: abrir painel pelo card).
- `tsc --noEmit` e `eslint src/features/commercial`: limpos.
- Não verificado no navegador.
