# 261209-adm — Resumo

- **Admin concede qualquer item**, "Perfis de acesso" incluído, para Atendente e
  Profissional. D-09 virou regra de quem concede: Gerente (e quem ganhou o item)
  segue recusado com `ACCESS_ITEM_NOT_GRANTABLE`, só o Admin espalha o item.
- `resolveAccess` não poda mais o override de item `grantable: false`; `grantable`
  vive só em `access-admin-rules`/`AccessAdminService`.
- `targetLock` agora recebe `actorCanManageAccess` (item `profissionais-perfis`
  ligado no ator) em vez de olhar o papel: quem ganha o item ajusta como o Gerente
  (D-05) — só Atendente/Profissional, nunca Gerente, Admin nem a si mesmo (D-08), e
  só itens que ele próprio tem (D-15). Mensagens novas: "Só o Administrador ajusta
  Gerentes." e "Você não tem o acesso Perfis de acesso."
- Sem escalada pela equipe: `updateMember`/`resetMemberPassword` usam o porteiro
  `profissionais-todos`, que para a atendente segue com as permissões do papel —
  ganhar "Perfis de acesso" não dá `member.editRole` ali (teste cobrindo).
- Frontend não mudou (tela já obedece `adjustable`/`lockReason`; `canManageAccess`
  já era por item).
- Testes: backend unidade authz 211 ok; integração 21 suítes / 295 testes ok
  (phase10-access-admin com 4 casos novos); tsc e eslint limpos.
