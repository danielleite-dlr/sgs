# 261224-exc — excluir grupo não acontecia, e o front engolia o erro

## Problema

Excluir um grupo definitivamente não fazia nada na tela: o diálogo ficava aberto, sem
mensagem. O log de plataforma de staging (`platform_log`, kind `client_error`) mostrou seis
ocorrências do mesmo erro, de 24/12:

```
unhandledrejection | Invalid `prisma.$executeRaw()` invocation: Raw query failed.
Code: `23503`. Message: `update or delete on table "contract_versions" violates foreign key
constraint "contract_signature_requests_version_id_fkey" on table "contract_signature_requests"`
```

Duas falhas somadas:

1. `purge_bridal_group` não apaga `contract_signature_requests` (fase 16, criada depois da
   função). A tabela aponta para `contract_versions` e `contracts` com `ON DELETE NO
   ACTION`, então **todo grupo cujo contrato já foi para a ZapSign** recusava a exclusão.
2. O `onConfirm` da tela chamava a mutation sem `try`, dentro de um `void (async ...)()`:
   a exceção virava promessa rejeitada, ia para o reporter global e sumia da tela.

Junto, pedido do usuário: a confirmação da exclusão do grupo passa a ser sim/não, sem
digitar o nome.

## Tarefas

1. Migration `20261224210000_purge_group_signature`: `CREATE OR REPLACE` da função com o
   `DELETE FROM contract_signature_requests` antes de `contract_versions` (os signatários
   caem por cascade).
   verify: `npx jest --config jest-integration.config.ts --runInBand test/integration/hard-delete-member-bridal.e2e.spec.ts`

2. Teste de integração: grupo cujo contrato tem pedido de assinatura e signatário é
   excluído, e as duas tabelas ficam vazias.
   verify: mesmo spec

3. `BridalGroupDetailPage`: `try/catch` no `onConfirm`, mensagem no diálogo quando falha,
   e fechar o diálogo no sucesso.
   verify: `npx tsc --noEmit -p tsconfig.json` e o e2e de exclusão

4. `ConfirmByNameDialog`: `expectedName` opcional; sem ele, nada de digitação e os botões
   viram "Sim, excluir" / "Não". A exclusão de profissional e os leads seguem pedindo o
   nome.
   verify: `npx vitest run src/components/ui/__tests__/confirm-by-name-dialog.test.tsx`

5. e2e `exclusao-definitiva`: o grupo confirma sem digitar o nome.
   verify: `npx playwright test tests/exclusao-definitiva.spec.ts`
