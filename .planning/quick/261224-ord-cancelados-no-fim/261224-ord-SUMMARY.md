# 261224-ord — contrato cancelado no fim da fila

## O que mudou

Em "Todos", a lista de contratos passa a jogar os cancelados para o fim. Dentro de cada
grupo a ordem do servidor fica de pé (`createdAt` desc), porque o `sort` do JS é estável:
é só uma partição em dois blocos, não uma reordenação por data. Os outros filtros não
mudaram — e "Cancelados" lista só cancelado, então ali a regra não tem efeito.

## Decisões

- **No frontend, não na query.** A ordem é de apresentação e a página já tem a lista
  inteira em mãos para paginar de dez em dez; mexer no `orderBy` do Prisma obrigaria a
  carregar o critério em toda chamada de `contracts`, inclusive nas que a tela do cliente
  usa.
- **Só em "Todos".** Foi o que o usuário pediu, e é onde o problema aparece: com dez por
  página, um cancelamento recente empurrava para a segunda página os contratos que ainda
  pedem entrada, saldo ou assinatura.

## Verificação

- `npx vitest run src/features/bridal/__tests__/contracts-page.test.tsx` → 25 testes, com
  um caso novo: o servidor devolve o cancelado primeiro e a tela o mostra por último.
