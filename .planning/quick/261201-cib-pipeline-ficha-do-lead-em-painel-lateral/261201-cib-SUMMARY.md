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

## Complemento — rodapé com Ligação/WhatsApp (commit da2d019)
- Rodapé fixo no painel: "Registrar Ligação" abre o diálogo de interação com tipo Ligação; "Registrar WhatsApp" abre wa.me/55… em nova aba e o diálogo com tipo WhatsApp (sem telefone válido: só o diálogo + aviso).
- `InteractionFormDialog` ganhou `defaultType`; `whatsAppChatUrl` em `lib/commercial-labels.ts`.
- Testes: 72 passando (teste do painel cobre o botão WhatsApp). tsc e eslint limpos.
- Deploy do commit 9e6f74e/b2452c5 em sgs.jessicaseixasmakeup.com.br concluído (exit 0, HTTP 200).
