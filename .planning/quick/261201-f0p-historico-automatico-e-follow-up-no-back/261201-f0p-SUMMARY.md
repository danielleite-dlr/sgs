# Quick 261201-f0p — Summary

**Commit:** 29a3be9

- Migration `20261201120000_commercial_history_followup` aplicada no banco de dev (autorizada pelo usuário).
- Backend: `commercial-history.ts`, `commercial-followup.ts`; deals/interactions/reminders/win/dashboard/leads services.
- Frontend: selo "automático", histórico discreto no Registro, recarga ao mudar o negócio.

## Verificação
- Unit backend: 75 suítes / 929 testes. Integração Comercial (phase9-*, phase10-commercial, phase13): 14 suítes / 116 testes.
- Frontend commercial: 83 testes; tsc e eslint ok.
- Produção: ainda não aplicado (migration roda no deploy).
