# 261218-frm — formulário de contato no lugar dos planos

A seção de planos da home mostra preço de mentira (`R$ [preço]/mês`) e divide os
planos por tamanho de equipe, o que contraria D-15.2 (sem preço público) e D-15.9
(plano por grupo de módulos). Sai da home e, no lugar dela, entra um formulário que
captura o interessado: nome, WhatsApp, e-mail e segmento.

Decisão do usuário (18/12): o lead **grava no backend do Gestor Beauty**, não vai
para wa.me nem para serviço externo.

## Desenho

O interessado ainda não é salão nenhum: não tem organização, então a linha não é
multi-tenant. Vale o mesmo padrão de `platform_log` — tabela de plataforma, sem RLS,
escrita por endpoint público e lida só pelo painel de plataforma.

O host do site já proxya `/public/` para o backend (`infra/nginx/gestorbeauty-site.conf`),
então o formulário faz `fetch` same-origin. Sem CORS, sem variável de ambiente nova.

O `POST /public/leads/:org/:token` que já existe é outra coisa: é o formulário que
**um salão** publica para as clientes dele, preso a `organizationId` + token e ao
módulo Comercial. Não serve aqui.

## Tarefas

1. **Migration `site_lead`** — tabela de plataforma, sem RLS, com `CHECK` no segmento
   e índice por data. Comentário no topo dizendo por que não tem RLS.
   `verify:` `prisma migrate deploy` aplica; `\d site_lead` mostra a tabela sem policy.

2. **Modelo `SiteLead` no schema.prisma** — espelha a migration.
   `verify:` `prisma validate` e `prisma generate` passam; `tsc --noEmit` limpo.

3. **`SiteLeadService`** — valida nome (2–120), telefone por `phoneDigits`, e-mail e
   segmento; honeypot responde ok sem gravar; não loga corpo nem IP.
   `verify:` `npx jest --config jest.config.ts src/site-leads` verde.

4. **`SiteLeadController`** — `POST /public/site-leads`, `@Public()`, `ThrottlerGuard`
   com 5/min, `Cache-Control: no-store` e `X-Robots-Tag: noindex`.
   `verify:` teste de integração grava e o 6º envio no minuto responde 429.

5. **Seção `Contato` no site** — os quatro campos, rótulo visível em cada um, erro por
   campo, estado de enviando e mensagem de sucesso. Planos sai da home.
   `verify:` `vitest run` do site cobre validação, envio e sucesso.

6. **Âncoras** — menu e rodapé apontavam para `#planos`, que deixa de existir.
   `verify:` nenhum `href="#planos"` sobra; o link do menu leva ao formulário.

## Risco conhecido

Endpoint público grava no banco: sem throttle vira porta de spam. O limite de 5/min
por IP e o honeypot são o que segura; se não bastar, o passo seguinte é captcha, que
está fora deste quick.

## Fora de escopo

- Tela no painel de plataforma para ler os leads. Sem ela, o lead só sai por SQL.
- Notificação por e-mail quando um lead chega.
- Preço e planos de verdade (D-15.2 e D-15.9 seguem abertos na fase 15).
