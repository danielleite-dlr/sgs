# 261217-cct — Criar contrato como item de acesso por pessoa

## O que mudou
- **Catálogo de acesso** (`access-catalog.ts`): novo item de ação `criar-contrato`
  ("Criar e editar contrato", grupo Eventos, `requires`/`managerPermissions =
  [contract.write]`, `grantable: true`), listado em `NON_MENU_ACCESS_IDS` ao lado de
  `conceder-desconto`. O item `contratos` não concede mais `contract.write` — segue
  com leitura, pagamento, cancelamento e `bridal.read`.
- **Módulos** (`module-catalog.ts`): `criar-contrato` entra em `items` do módulo
  `contratos`, então some junto quando a empresa desliga Contratos.
- **API**: `createContract`, `updateContract`, `generateContractLink` e
  `contractPreviewPdf` passaram de `@RequireAccess('NOIVAS_CONTRATOS')` para
  `@RequireAccess('criar-contrato')`. Leitura, pagamento e cancelamento ficaram onde
  estavam.
- **Frontend**: `useCanWriteContract()` em `bridal-permissions.ts`, usado em
  ContractsPage, ContractDetailPage e BridalGroupDetailPage.

## Decisões
- **Porteiro único, não OU com `contratos`** (igual à Armadilha 1 do 12.1): se o gate
  aceitasse `contratos` também, desligar "Criar e editar contrato" de um Gerente não
  faria nada, porque `contratos` nasce ligado com as permissões do papel.
- **`contract.write` sai de `managerPermissions` do item `contratos`**: se ficasse, a
  união de permissões acenderia o botão na tela para quem a API recusa. Efeito
  colateral assumido: quem ganhar só "Contratos" (ex.: uma profissional) passa a ler,
  receber pagamento e cancelar, mas não criar — é a granularidade pedida. Ninguém no
  staging tinha esse ajuste gravado (`member_access_overrides` com `item_id` em
  `contratos`/`noivas`: 0 linhas), então não há regressão de acesso já concedido.
- **A tela usa o item, não a união**: com `myAccess` carregado,
  `useCanWriteContract()` olha `criar-contrato`; sem ele, mantém o espelho por papel,
  senão o botão sumiria no intervalo entre abrir o app e a primeira leitura.
- **Sem migração**: `member_access_overrides` é genérica por `item_id`.

## Verificação
- `npx jest --config jest.config.ts src/contracts src/admin src/authz` → 26 suítes,
  405 testes.
- `npx jest --config jest-integration.config.ts --runInBand
  test/integration/phase10-bridal-access.e2e.spec.ts` → 6 testes, com os dois novos
  (Atendente só cria com o item ganho; Gerente com o item desligado não cria e segue
  lendo). Também `phase13-module-guard` e `phase41-contract-preview` → 17 testes.
- `npx vitest run src/features/bridal` → 23 arquivos, 185 testes, com o novo caso de
  tela (Atendente com `criar-contrato` desligado/ganho). `src/features/access`,
  `src/components/layout` e `src/__tests__` → 155 testes.
- `npx tsc --noEmit` nas duas pontas.

## O que não entrou
- Ligar o item para a Bianca: é um clique em Profissionais › Bianca › Permissões ›
  Eventos › "Criar e editar contrato", depois do deploy.
- Playwright não rodou (os cenários de contrato entram como Admin, que tem todos os
  itens ligados).
- A regra "override igual ao padrão é no-op" continua como está (D-05/D-08).
