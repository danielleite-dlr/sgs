# Fase 14 — Validação

## Gate local (2026-12-09)

| Verificação | Resultado |
|---|---|
| `jest` backend (unit) | 84 suítes, 1021 testes |
| `jest-integration` | 123 suítes, todas verdes (17 novas em `phase14-clinic`) |
| `vitest` frontend | 198 arquivos, 1467 testes |
| `tsc --noEmit` backend e frontend | limpo |
| `eslint --max-warnings 0` backend e frontend | limpo |

Nota: rodar as 123 suítes de integração num único processo estoura o heap do
Node nesta VPS (2 GB, OOM depois de ~66 suítes). Rodadas em 4 blocos, todas
verdes; a união cobre as 123. Não é falha de teste.

Migração validada em banco descartável criado do zero (`prisma migrate deploy`
das 39 migrações) antes de encostar em qualquer banco com dado.

## Deploy staging — 2026-12-09 00:19–00:30 (-03)

Commit: `13f10fc` feat(14-01)

1. **Backup antes**: `/root/sgs-backups/stg-pre-clinica-20261209-0019.sql.gz`
   (574.649 bytes, feito às 00:19, antes do deploy).
2. **Deploy**: `./scripts/deploy-staging.sh` → "✓ Deploy concluído".
   `Applying migration 20261208000000_phase14_clinic` → aplicada.

### Conferências (somente leitura)

| Item | Esperado | Obtido |
|---|---|---|
| Migração registrada | 1 linha com `finished_at` | `20261208000000_phase14_clinic` ✅ |
| Grupos × módulos | Clínica 7, Salão 5, Studio 8 | Clínica 7, Salão 5, Studio 8 ✅ |
| RLS das 5 tabelas novas | `t\|t` em todas | todas `true\|true` ✅ |
| `clinical_records` / `anamnesis_responses` | 0 (nada criado pela migração) | 0 / 0 ✅ |
| `organization_module_overrides` | 2, de 05/12 (teste da fase 13) | 2, `updated_at` 2026-12-05 ✅ |
| Módulos efetivos da CLINICA TESTE | ganha prontuario e anamnese | anamnese, financeiro, pacotes, produtos, prontuario ✅ |
| `/login` | 200 | 200 ✅ |
| Logs do backend | sem erro de schema GraphQL | sem erro ✅ |
| Campo novo no schema | `clinicalRecords` existe | `UNAUTHENTICATED` (campo existe; inexistente dá 400) ✅ |

### Dados da Studio JS — iguais antes e depois

| Tabela | Antes | Depois |
|---|---|---|
| clients | 226 | 226 |
| comandas | 124 | 124 |
| contracts | 63 | 63 |
| bridal_groups | 64 | 64 |
| commercial_leads | 321 | 321 |
| organizations | 4 | 4 |

Nada mudou para a Studio de noivas nem para o Salão de beleza: os módulos novos
estão ligados só no grupo Clínica de estética.

## Deploy staging 2 — 2026-12-09 01:05 (-03)

Commit: `d664e4b` — cadastrar cliente pelo formulário + correção do e2e da
fase 13 (`8 de 8 módulos` → `de 10`). Sem migração nova, só frontend e teste.

| Item | Obtido |
|---|---|
| CI do commit | 7 jobs `success` |
| `vitest` frontend | 199 arquivos, 1470 testes |
| Bundle servido | contém "Cadastrar nova cliente" e `new-client-save` ✅ |
| `/login` | 200 ✅ |

## Por que as telas não apareciam para a conta do Daniel

Não foi o deploy: módulos novos estão ligados só no grupo **Clínica de
estética**, cuja única empresa em staging é a **CLINICA TESTE** — e a conta do
Daniel não é membro dela (lá só existe a OLIVIA, ADMIN). Na Studio JS Beauty,
do grupo Studio de noivas, o menu Clínica fica oculto por desenho (D-01).

Para ver sem mudar o grupo da Studio: `/admin` → Empresas → Studio JS Beauty →
ligar Prontuário e Anamnese (exceção por empresa da fase 13,
`adminSetOrganizationModule`). Vale só para essa empresa.

Conferido também que as permissões `clinical.*` / `anamnesis.*` estão semeadas:
as roles de sistema são globais (`organization_id` nulo), então o bloco E da
migração cobre todas as empresas.

## Pendente

- [ ] Verificação humana nas telas: criar modelo de anamnese (ou usar o
      sugerido), preencher uma ficha, registrar um atendimento no prontuário e
      conferir a aba Prontuário na ficha da cliente, na empresa CLINICA TESTE.
- [ ] CI verde no commit publicado.
