# Quick 261217-pub — Listas do catálogo: telefone sem quebra, busca, público e ícones

## O que mudou

### Profissionais
- O e-mail saiu da coluna própria e virou a segunda linha (menor, cinza) da coluna **Nome**,
  junto dos selos. Com uma coluna a menos, telefone, papel e status ganharam
  `whitespace-nowrap` e o telefone não quebra mais.
- **Categorias** mostram no máximo 3 chips e resumem o resto num chip "+N", com `title`
  listando as que ficaram de fora — era o que deixava a linha com duas alturas.

### Campo "Público" (noiva | debutante | social)
- Novo em `packages` e `services`: coluna `audience varchar(12)`, nula, com CHECK restringindo
  aos três valores (migration `20261217180000_catalog_audience`).
- `src/catalog/audience.ts`: `normalizeAudience` aceita maiúscula e espaço, trata null/'' como
  "não definido" e recusa o resto com `INVALID_AUDIENCE` em pt-BR.
- No create grava o que veio; no update, **omitido mantém e null limpa** — a mesma convenção já
  usada por `contractDescription` e pela entrada do contrato.
- Select "Público" no formulário de pacote e no de serviço, começando em "Não definido".

### Pacotes e Serviços
- Campo de busca por nome (sem acento/maiúscula, todas as palavras), com mensagem própria
  quando nada casa. Em Serviços a busca também olha a categoria.
- Filtro de público com quatro opções: Todos os públicos, Noiva, Debutante, Social e
  Sem público definido.
- Selo do público ao lado do nome, escondido para quem ainda não tem.
- Coluna de ações: ícones diretos no lugar do menu de 3 pontinhos — lápis, cronograma do dia e
  lixeira em Pacotes; lápis e lixeira em Serviços, com a confirmação de sempre.

## Decisões

1. **Campo novo em vez de adivinhar pelo nome.** Pelos nomes do estúdio ("Elegance", "Glam",
   "Ouro Rosa", "Spa dos 15") não dá para saber o público; só "MAKE E PENTEADO - SOCIAL" e
   "Spa dos 15" se entregam. Um filtro que erra em metade da lista é pior que não ter. Os itens
   existentes nascem "não definido" e aparecem no filtro "Sem público definido", que serve de
   fila de trabalho para classificá-los.

2. **Null é "não definido", não "social".** Chutar "social" marcaria errado todo pacote de noiva
   já cadastrado, e o erro ficaria invisível.

3. **CHECK no banco além da validação no serviço.** O valor é pequeno e fechado; deixar o banco
   recusar lixo custa uma linha e protege de qualquer caminho que não passe pelo serviço.

4. **Ícones diretos, sem perder a confirmação.** Excluir e desativar continuam abrindo o diálogo
   de confirmação; o que sumiu foi o clique a mais do menu.

## Verificação

- `npx jest --config jest.config.ts` — 90 suítes, 1090 testes (4 novos de `audience.spec.ts`).
- `npx vitest run` na suíte inteira do frontend — 1557 testes, incluindo os 10 novos de
  `catalogo-publico-261217-pub.test.tsx` e os 2 novos de `profissionais-page.test.tsx`.
- `npx tsc --noEmit` nos dois apps; `eslint` nos arquivos tocados.
- Integração: `catalog-packages` (teste 16: grava, mantém quando omitido, limpa com null e
  recusa inválido sem gravar), `catalog-services` (teste 7, idem), `visit-package-options`,
  `phase42-package-timeline`, `phase91-package-assistant`, `catalog-categories`,
  `phase13-modules-schema` — 54 testes verdes.
- `prisma migrate deploy` aplicado no Postgres de dev.

## Fora do escopo / achados

- Os pacotes e serviços existentes continuam sem público: a classificação é manual, pela tela.
- `visitPackageOptions` ainda deduz "social" por assistente/contrato, sem usar o campo novo.
  Trocar aquela regra mexe em agendamento avulso e pede quick próprio.
- **Achado durante a verificação:** duas descrições em sequência no SDL
  (`"Omitido mantém; null limpa"` seguida da descrição do campo) quebram o parse do
  **schema inteiro** — `Syntax Error: Expected Name, found String`. Pegou só na integração,
  porque `tsc` e os unitários não leem o `.graphql`. Corrigido juntando as duas numa descrição
  só; vale lembrar que mexer no SDL pede rodar integração.
