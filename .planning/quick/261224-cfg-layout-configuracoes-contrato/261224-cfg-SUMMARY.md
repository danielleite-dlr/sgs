# 261224-cfg — O vão branco na aba Configurações de Contratos

## O que mudou

**`apps/frontend/src/features/bridal/components/ContractSettingsTab.tsx`**

- "Dados do studio" e a dupla "Papel timbrado" + "Prazos" passam a dividir uma grade de
  duas colunas (`lg:grid-cols-2`); abaixo de `lg` continuam empilhados.
- "Textos do contrato" ocupa a largura inteira, com os campos em duas colunas. As
  "Cláusulas II a VIII" — o campo de 20 linhas — ficam com `lg:col-span-2`, porque é onde
  se edita texto de contrato de verdade.
- Os três `Card` desta aba receberam `max-w-none`.

**`apps/frontend/src/features/bridal/components/LetterheadUpload.tsx`**

- Mesmo `max-w-none` no seu `Card`. O componente só é usado nesta aba.

## Por que o vão existia

`components/ui/card.tsx` declara `w-full max-w-[400px]` no `Card`. Quem usa `Card` para
em 400 px; "Cláusula de cancelamento", "Alertas" e "Janela do dia do evento" são
`<section>` solta e usam a largura toda. Em tela larga isso virava meia página vazia do
topo até os Textos do contrato, e uma borda desalinhada no meio.

## Decisões

- **O `Card` do DS não foi tocado.** O teto de 400 px vale para a aplicação inteira;
  removê-lo arrumaria esta tela e mexeria em todas as outras sem ninguém pedir. Se for
  para rever esse padrão, é trabalho próprio, com as telas na mão.
- **Duas colunas só a partir de `lg`.** Em tela estreita a coluna única já estava certa.

## Verificação

- `npx vitest run contract-settings-tab.test.tsx contracts-page.test.tsx` → **33/33**
- `npx tsc --noEmit -p tsconfig.json` → limpo
- `npx eslint src/features/bridal --max-warnings 0` → limpo

Smoke, como combinado para os ajustes de layout: sem bateria completa nem Playwright.

## O que não entrou

- Rever o `max-w-[400px]` do `Card` do design system.
- Qualquer mudança nos campos, textos ou regras da aba — só o arranjo.
