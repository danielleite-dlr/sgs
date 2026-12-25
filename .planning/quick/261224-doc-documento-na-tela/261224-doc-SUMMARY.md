# 261224-doc — o documento na tela é sempre o contrato timbrado

## O que mudou

O card do fim da tela do contrato deixou de mostrar texto corrido. Agora mostra o
documento, nos três caminhos:

| Situação | O que aparece |
|---|---|
| Assinado na ZapSign | a via assinada pelas duas partes (PDF de lá), com download e SHA-256 |
| Assinado fora do sistema | o contrato do sistema, com papel timbrado e sem assinatura, com o selo verde "Assinado fora do sistema em …" |
| Aguardando assinatura | o mesmo contrato timbrado, com o selo "Aguardando assinatura" |

O texto da versão não sumiu: ficou recolhido em "Ver o texto da versão N · SHA-256 …", que
é o que casa com o hash gravado no contrato, e volta a ser o conteúdo do card se o PDF não
vier (erro ou sem permissão).

## Decisões

- **O PDF é o do servidor** (`contractPdf`), o mesmo do botão "Baixar PDF": é o documento
  real, com timbrado, tabelas e as linhas de assinatura. Em contrato sem aceite ele sai com
  o carimbo de "documento não aceito", o que é justamente o que se quer ver em quem
  aguarda assinatura.
- **Uma consulta por contrato aberto**, não sob demanda. O PDF é gerado no servidor a cada
  abertura da tela; `cache-first` evita refazer ao voltar. Se isso pesar, o caminho é
  guardar o PDF da versão, não tirar o documento da tela.
- **Fallback para o texto.** Com `skip` por permissão, erro de rede ou PDF ausente, o card
  volta ao texto da versão em vez de ficar vazio.
- **Via da ZapSign tem precedência**, mas se ela não existir (download que falhou), o
  documento do sistema entra no lugar — o card nunca fica sem contrato.

## Verificação

- `npx vitest run src/features/bridal` → 27 arquivos, 257 testes, com dois casos novos:
  aguardando assinatura mostra o PDF e o selo; assinado fora do sistema mostra o mesmo PDF,
  com o selo e a data, e nenhuma marca de "via assinada".
- `tsc` e `eslint` limpos.

## O que não entrou

- Anexar o papel assinado digitalizado. O selo diz que houve assinatura fora do sistema,
  mas a folha assinada continua só com o studio.
