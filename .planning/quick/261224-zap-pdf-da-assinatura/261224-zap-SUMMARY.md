# 261224-zap — SUMMARY

**Pedido:** o PDF enviado para a ZapSign (CT-2027-044 em anexo) com quatro problemas:
carimbo de "documento não aceito", Celular 1 sem máscara, falta de espaço de assinatura e
nome do arquivo sem o número do contrato.

## O que mudou

1. **Carimbo fora do arquivo de assinatura** — `ContractSignatureService.generate` renderiza
   com `notice: null`. O download interno pré-aceite continua com "Aguardando aceite
   digital — documento não aceito", que é o que distingue uma via interna da final.
2. **Telefones formatados** — `buildSnapshot` passa celular 1, 2 e 3 por `formatPhone`:
   `+5511989897687` vira `(11) 98989-7687`, venha como vier do cadastro. Como é no
   snapshot, vale para o PDF, o texto puro e a tela de aceite.
3. **Espaço de assinatura** — `drawSignatures` reserva `SIGNATURE_SPACE = 60` pt livres
   acima de cada linha, no lugar dos 30 anteriores.
4. **Nome do arquivo** — `contractFileName(code, kind, nome, data)` devolve
   `CT-2027-048 - Noiva Luciana Aguiar - 09-01-2027.pdf`. O mesmo nome, sem a extensão, vai
   como título do documento na ZapSign, no lugar de `Contrato CT-2027-044`. A prévia usa a
   mesma função com o código `PRÉVIA`.

## Decisões

- **Formatar no snapshot, não no layout do PDF**: o snapshot é o documento; formatar só na
  hora de desenhar deixaria o texto puro e o aceite público com o número cru.
- **Nome de arquivo com espaços e hífens, sem acento**: precisa atravessar
  Content-Disposition, Windows e a API da ZapSign. O `clean()` tira acento e tudo que não
  for letra, número, espaço, ponto ou hífen.
- **Sem `signature_placements`**: a ZapSign anexa a página de assinaturas dela. O espaço
  reservado serve para a assinatura posicionada, se um dia mandarmos o posicionamento.

## Verificação

- Backend: **94 arquivos / 1120 testes** em 36 s.
- Integração `phase16-zapsign-signature` **13/13**, com duas asserções novas no envio: o
  `name` do documento no formato novo e o PDF inflado sem "Aguardando aceite digital".
- Playwright `noivas-contrato` **9/9**, `debutante-contrato` e `contrato-previa` verdes
  (os dois primeiros conferem o nome do arquivo baixado, agora no formato novo).
- Amostras do PDF conferidas à vista: faixa de assinatura limpa e Celular 1 formatado.
- `tsc` e `eslint` limpos no backend e no e2e.

## Observação para depois

O teste `noivas-contrato.spec.ts:62` fechou em **30,1 s** contra o teto de 30 s desta VPS —
falhou numa rodada e passou na seguinte sem mudança nenhuma. No CI ele roda folgado; se
voltar a incomodar aqui, o caminho é dar um teto próprio a esse teste.

## O que não entrou

- Posicionamento de assinatura na API da ZapSign (rubrica sobre a linha).
- Renomear contratos já enviados.
