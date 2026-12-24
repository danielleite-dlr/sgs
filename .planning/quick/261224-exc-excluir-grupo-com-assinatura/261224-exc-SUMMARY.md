# 261224-exc — excluir grupo falhava calado quando havia assinatura

## O que mudou

**A função SQL.** `purge_bridal_group` apagava contrato, versões, aceites, tokens,
pagamentos, caixa, comandas e agenda, mas não `contract_signature_requests` — tabela da
fase 16, criada depois da função, que aponta para `contract_versions` e `contracts` com
`ON DELETE NO ACTION`. Resultado: **todo grupo cujo contrato já tinha ido para a ZapSign
recusava a exclusão** com `23503`. Migration `20261224210000_purge_group_signature` repõe
a função com o `DELETE` que faltava antes de `contract_versions`; os signatários caem por
cascade do pedido.

**A tela.** O `onConfirm` chamava a mutation dentro de `void (async () => ...)()` sem
`try`: a exceção virava promessa rejeitada, ia para o reporter global (daí o `POST
/public/client-errors` que aparecia no inspecionar, ao lado do `/graphql`) e **a tela não
mudava nada** — diálogo aberto, sem mensagem, como se o clique não tivesse acontecido.
Agora há `try/catch`, a falha aparece dentro do diálogo e o sucesso fecha o diálogo antes
de navegar. Também passou a tratar `deletedId` nulo sem erros, que antes saía calado.

**A confirmação.** A exclusão do grupo virou sim/não: `expectedName` é opcional no
`ConfirmByNameDialog` e, sem ele, o campo de digitação some e os botões viram "Sim,
excluir" / "Não". Exclusão de profissional e os leads continuam pedindo o nome digitado.

## Como foi encontrado

Não pela tela: pelo log. `platform_log` do staging (`kind = 'client_error'`) tinha seis
registros do mesmo `unhandledrejection` com a violação de chave estrangeira, o mais recente
às 23:10 de 24/12. O quick 261209-log, que fez a tela reportar a própria quebra, é o que
tornou isso visível.

## Decisões

- **Repor a função inteira** numa migration nova, em vez de um `ALTER`: é como as outras
  mudanças dela foram feitas, e deixa o corpo atual legível num arquivo só.
- **Mensagem genérica no `catch`**: o erro do Prisma traz nome de tabela e constraint, que
  não dizem nada a quem usa. O relato completo continua indo para o log de plataforma.
- **Sim/não só aqui.** A digitação do nome se justifica onde o engano é caro e silencioso;
  no grupo, a tela já lista o que será apagado e o usuário pediu o caminho curto. Onde ela
  fica (profissional, leads), nada mudou.

## Verificação

- `npx jest --config jest-integration.config.ts --runInBand test/integration/hard-delete-member-bridal.e2e.spec.ts` → 12/12, com o caso novo (grupo com pedido de assinatura e signatário) que falha sem a migration.
- `npx vitest run src/features/bridal src/components/ui/__tests__/confirm-by-name-dialog.test.tsx` → 28 arquivos, 262 testes (2 novos no diálogo).
- Playwright `exclusao-definitiva` + `contrato-pela-noiva` → 7/7.
- `tsc` limpo em backend e frontend; `eslint` limpo nos arquivos tocados.

## O que não entrou

- Varredura das outras funções de purga (`purge_member`) atrás do mesmo tipo de buraco:
  tabela nova que entra depois sem ser incluída. Vale um teste que compare as FKs sem
  cascade com o que a função apaga.
- A exclusão continua sem desfazer: segue valendo o aviso do 261224-grp.
