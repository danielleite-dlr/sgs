# 261217-cct — Criar contrato como item de acesso por pessoa

**Pedido:** "a profissional Bianca, do Studio JS Beauty, tem permissão de Eventos mas
não aparece botão novo contrato para ela" → implementar a opção 2 (item granular).

## Situação antes
Bianca é ATENDENTE. O papel traz `contract.read` e `contract.payment`, nunca
`contract.write`. Como `contratos` exige só `contract.read`, o item nasce LIGADO para
ela (`defaultEnabled: true`) — a tela de permissões mostra Eventos inteiro ligado — e
item ligado por padrão entrega apenas as permissões do papel (D-05). Pior: override
igual ao padrão é no-op (`access-resolve.ts`), então não havia como o Admin conceder
`contract.write` a uma atendente. Quem é PROFISSIONAL, que não tem `contract.read`,
ganhava o item de verdade e podia criar contrato — o inverso do esperado.

## Tarefas
1. `access-catalog.ts`: item de ação `criar-contrato` ("Criar e editar contrato",
   grupo Eventos, `requires`/`managerPermissions = [CONTRACT_WRITE]`, `grantable: true`)
   e `NON_MENU_ACCESS_IDS` passa a listar os dois itens de ação. `contract.write` SAI
   de `managerPermissions` do item `contratos`, senão a UI mostraria o botão para quem
   a API recusa.
   verify: `npx jest --config jest.config.ts src/authz/access/access-catalog.spec.ts src/authz/access/access-resolve.spec.ts`
2. `module-catalog.ts`: `criar-contrato` entra em `items` do módulo `contratos` (some
   junto quando a empresa desliga Contratos).
   verify: `npx jest --config jest.config.ts src/authz/modules`
3. `contracts.resolver.ts` e `acceptance/contract-preview.resolver.ts`: as quatro
   operações de escrita (`createContract`, `updateContract`, `generateContractLink`,
   `contractPreviewPdf`) trocam `@RequireAccess('NOIVAS_CONTRATOS')` por
   `@RequireAccess('criar-contrato')` — porteiro único, como `conceder-desconto`, para
   que desligar o item realmente barre (Armadilha 1 do 12.1). Leitura, pagamento e
   cancelamento seguem em `NOIVAS_CONTRATOS`.
   verify: `npx jest --config jest.config.ts src/authz` e
   `npx jest --config jest-integration.config.ts --runInBand test/integration/phase10-bridal-access.e2e.spec.ts`
4. Frontend: `useCanWriteContract()` em `bridal-permissions.ts` — com `myAccess`
   carregado vale o item (`itemPermissionIn('criar-contrato','contract.write')`), sem
   ele continua o espelho por papel. Usado em ContractsPage, ContractDetailPage e
   BridalGroupDetailPage no lugar de `useBridalPermission('contract.write')`.
   verify: `npx vitest run src/features/bridal`
5. Tipos nas duas pontas.
   verify: `npx tsc --noEmit -p tsconfig.json` em `apps/backend` e `apps/frontend`

## Fora de escopo
- Sem migração: `member_access_overrides` é genérica por `item_id`.
- Não mexer na regra "override igual ao padrão é no-op" (D-05/D-08 valem).
- Ligar o item para a Bianca no staging é operação de tela, não de código.
