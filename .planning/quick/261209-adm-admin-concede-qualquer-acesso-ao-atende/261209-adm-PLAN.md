# 261209-adm — Admin concede qualquer acesso ao atendente

**Pedido:** "eu tenho que conseguir como admin dar qualquer permissão para um atendente".

## Situação antes
A tela de acessos por pessoa já liga/desliga todos os itens do catálogo, menos um:
`profissionais-perfis` ("Perfis de acesso") tem `grantable: false` e ficava fora do
alcance de qualquer um para Atendente/Profissional (D-09), inclusive do Admin. O
bloqueio aparecia em três lugares:

1. `resolveAccess` apagava o override `true` do item para papel travado;
2. `itemAdjustability` devolvia `adjustable: false` (cadeado na tela);
3. `AccessAdminService.set` recusava com `ACCESS_ITEM_NOT_GRANTABLE`.

## Tarefas
1. `access-resolve.ts`: tirar a poda do override — `grantable` passa a ser regra de
   quem CONCEDE, não de resolução. O que está gravado vale para todo papel.
2. `access-admin-rules.ts`:
   - `itemAdjustability` libera tudo quando o ator é ADMIN;
   - `targetLock` passa a depender do item `profissionais-perfis` ligado no ator
     (`actorCanManageAccess`) em vez do nome do papel, para que quem recebe o item
     ajuste como o Gerente (D-05), mantendo D-08 (não mexe em Gerente, no Admin nem
     em si mesmo) e D-09 para quem não é ADMIN.
3. `access-admin.service.ts`: `grantable` e D-15 só barram ator não-ADMIN; passar
   `actorCanManageAccess` nas três chamadas de `targetLock`.
4. Testes: unidade (`access-admin-rules.spec`, `access-resolve.spec`) e integração
   (`phase10-access-admin.e2e.spec`) — Admin concede, Gerente não concede, atendente
   com o item ajusta Profissional mas não a si mesma, não espalha o item e segue
   preso ao D-15.

## Fora de escopo
Frontend não muda: a tela já obedece `adjustable`/`lockReason` da API e
`myAccess.canManageAccess` já olha o item, não o papel.
