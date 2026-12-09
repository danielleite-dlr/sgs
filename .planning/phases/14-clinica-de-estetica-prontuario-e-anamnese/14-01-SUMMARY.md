---
phase: 14-clinica-de-estetica-prontuario-e-anamnese
plan: 01
subsystem: clinic
tags: [modules, authz, clinic, prontuario, anamnese, lgpd]
requires: [module-catalog, module-resolve, access-catalog]
provides: [clinic-module, prontuario, anamnese]
affects: []
key-files:
  created:
    - apps/backend/prisma/migrations/20261208000000_phase14_clinic/migration.sql
    - apps/backend/src/clinic/anamnesis-value.ts
    - apps/backend/src/clinic/anamnesis-value.spec.ts
    - apps/backend/src/clinic/clinical-records.service.ts
    - apps/backend/src/clinic/anamnesis-forms.service.ts
    - apps/backend/src/clinic/anamnesis-responses.service.ts
    - apps/backend/src/clinic/clinic-mappers.ts
    - apps/backend/src/clinic/clinic.resolver.ts
    - apps/backend/src/clinic/clinic.module.ts
    - apps/backend/src/graphql/schema/clinic.graphql
    - apps/backend/test/integration/phase14-clinic.e2e.spec.ts
    - apps/frontend/src/features/clinic/api/clinic.api.ts
    - apps/frontend/src/features/clinic/lib/form-draft.ts
    - apps/frontend/src/features/clinic/lib/answer-draft.ts
    - apps/frontend/src/features/clinic/components/ClientSearchSelect.tsx
    - apps/frontend/src/features/clinic/components/AnamnesisFormBuilder.tsx
    - apps/frontend/src/features/clinic/components/AnamnesisFillFields.tsx
    - apps/frontend/src/features/clinic/components/ClientClinicalTab.tsx
    - apps/frontend/src/features/clinic/pages/ProntuariosPage.tsx
    - apps/frontend/src/features/clinic/pages/AnamnesesPage.tsx
    - apps/frontend/src/features/clinic/pages/AnamneseModelosPage.tsx
    - apps/frontend/src/features/clinic/__tests__/anamnesis-draft.test.ts
    - apps/frontend/src/features/clinic/__tests__/anamnesis-fill-fields.test.tsx
    - apps/frontend/src/features/clinic/__tests__/clinica-menu-modules.test.ts
  modified:
    - apps/backend/src/authz/permissions.catalog.ts
    - apps/backend/src/authz/access/access-catalog.ts
    - apps/backend/src/authz/modules/module-catalog.ts
    - apps/backend/src/admin/admin-module-text.ts
    - apps/backend/prisma/schema.prisma
    - apps/backend/src/app.module.ts
    - apps/frontend/src/components/layout/menu-config.ts
    - apps/frontend/src/features/access/modules.ts
    - apps/frontend/src/features/operations/operations-permissions.ts
    - apps/frontend/src/router.tsx
    - apps/frontend/src/pages/ClienteDetailPage.tsx
duration: ~2h
completed: 2026-12-09
---

# Phase 14 Plan 01: Clínica de estética — Prontuário e Anamnese

Dois módulos novos (`prontuario` e `anamnese`) ligados por padrão só no grupo
"Clínica de estética", em cima da estrutura de módulos da fase 13. Prontuário é
o histórico clínico da cliente (procedimento, profissional, evolução); anamnese
são fichas de avaliação com **modelos configuráveis pela própria clínica**.

Agenda por sala foi tirada do escopo a pedido do usuário (volta quando a
necessidade aparecer).

## Decisões

- **D-01** Anamnese configurável, não formulário fixo: `anamnesis_forms` +
  `anamnesis_questions` com 7 tipos de resposta (texto curto/longo, sim-não,
  escolha única/múltipla, número, data).
- **D-02** `anamnese` requires `prontuario` (D-07 da fase 13): a ficha vive no
  prontuário da cliente, então desligar o prontuário derruba a anamnese junto.
- **D-03** Sem fotos/anexos na v1 (decisão do usuário).
- **D-04** Snapshots na ficha: cada resposta guarda enunciado e tipo
  (`label_snapshot`, `kind_snapshot`) e cada ficha guarda o nome do modelo.
  Editar ou excluir o modelo depois **não reescreve** o que a cliente
  respondeu; a pergunta removida solta o vínculo (`question_id` nulo) sem
  apagar a resposta.
- **D-05** Valor da resposta em JSONB (`value`), com codificação por tipo.
  Preserva a ficha como registro em vez de otimizar consulta por resposta.
- **D-06** LGPD art. 11 (dado de saúde) + art. 6º III (necessidade):
  **atendente não tem acesso**. Admin e Gerente têm tudo; Profissional registra
  a evolução e preenche fichas, mas não edita modelos (`anamnesis.manage`).
- **D-07** Exclusão do prontuário é lógica (`deleted_at`); modelo de anamnese
  também. Desligar módulo nunca apaga dado (D-03 da fase 13).
- **D-08** Modelo sugerido de anamnese estética criado **por mutation**
  (`createSuggestedAnamnesisForm`), não por seed de migração: a clínica clica
  "Usar modelo sugerido" e edita. Mantém dado de tenant fora da migração.

## Tasks

1. Permissões `clinical.*` / `anamnesis.*` + itens de acesso (`prontuario`,
   `anamnese-fichas`, `anamnese-modelos`) no grupo "Clínica" + porteiro
   `ANAMNESE`; os dois módulos no catálogo com `requires`.
2. Migração: 5 tabelas com RLS forçada, triggers de `updated_at`, permissões por
   papel, módulos ligados no grupo Clínica de estética e
   `admin_module_data_counts` recriada somando prontuários, fichas e modelos.
3. Backend: domínio puro de valores (`anamnesis-value.ts`), 3 services,
   mapeadores, resolver com porteiros e `clinic.graphql`.
4. Frontend: menu "Clínica" com 3 folhas, 3 telas (prontuários, fichas,
   construtor de modelos), aba Prontuário na ficha da cliente e rotas sob
   `AccessRoute`.

## Deviations

- Agenda por sala não implementada (escopo cortado pelo usuário na conversa).
- `operations-permissions.ts` ganhou as permissões da clínica no espelho por
  papel (fallback antes do primeiro `myAccess`), seguindo o que já existia ali.

## Verificação

- `jest src/authz`: 11 suítes, 205 testes verdes (inclui o inventário de módulos,
  que exige operação guardada para cada módulo novo).
- `jest` backend completo: 84 suítes, 1021 testes verdes.
- Integração `phase14-clinic`: 16 testes verdes (guard por módulo, RLS
  cross-tenant, obrigatórias, snapshots, matriz de papéis).
- Integração `phase13`: 11 suítes, 79 testes verdes (seed do grupo atualizado
  para `BASICOS + anamnese + prontuario`, `adminModules` agora com 10).
- `vitest` frontend: 195 arquivos, 1451 testes verdes.
- `tsc` e `eslint` limpos nos dois apps (`--max-warnings 0`).
- Migração validada em banco descartável do zero antes de aplicar no `sgs_dev`.

## Pendente

- Verificação humana nas telas (criar modelo, preencher ficha, ver prontuário).
- Deploy em staging.

## Self-Check: PASSED
