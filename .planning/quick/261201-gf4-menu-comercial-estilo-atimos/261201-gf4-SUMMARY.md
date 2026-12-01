# Quick 261201-gf4 — Summary

**Commit:** ddf40fc

## Correções em relação ao Atimos
- Aviso de atrasados uma vez por sessão (Atimos: a cada visita).
- "Taxa de conversão" mostra % de fato; períodos por dia de calendário (Atimos: UTC/mesmo horário).
- "Hoje" nos lembretes = dia de calendário (Atimos: próximas 24 h).
- Ficha com várias negociações por lead (SGS) e ações de Ligar/WhatsApp (o Atimos não tem).
- Excluir etapa pede destino dos negócios; excluir lead pede confirmação por nome.
- Não copiado: exigir interação do dia para concluir lembrete; rótulos de campo configuráveis; widget ChatLead (o SGS tem o Formulário do site).

## Verificação
- Frontend commercial: 17 arquivos / 93 testes; tsc, eslint, vite build ok.
- Backend: unit 929; integração Comercial 15 suítes / 118 testes.
- Não verificado no navegador.
