# 261224-zap — O PDF que vai para a ZapSign

**Pedido:** "temos um problema com o PDF que está sendo gerado e enviado para ZapSign",
com o CT-2027-044 em anexo. Na conversa, quatro pontos:

1. o carimbo "Aguardando aceite digital — documento não aceito" vai no arquivo que a
   cliente recebe para assinar;
2. Celular 1 sai cru (`+5511989897687`) enquanto Celular 2 e 3 saem formatados;
3. falta espaço de assinatura no documento;
4. o nome do arquivo precisa ser
   `CT-2027-048 - Noiva Luciana Aguiar - 09-01-2027`.

## Tarefas

1. O PDF mandado para a ZapSign vai sem o carimbo de "não aceito"; o download interno
   pré-aceite continua com ele.
   verify: `npx jest --config jest.config.ts src/contracts/signature/contract-signature.service.spec.ts`
2. Telefones da contratante formatados no snapshot (celular 1, 2 e 3), venham como
   vierem do cadastro.
   verify: `npx jest --config jest.config.ts src/contracts/domain/contract-snapshot.spec.ts`
3. Espaço de assinatura: as linhas ganham altura livre acima para caber a assinatura.
   verify: `npx jest --config jest.config.ts src/contracts/acceptance/pdf/contract-layout.spec.ts`
4. `contractFileName` passa a `CT-2027-048 - Noiva Luciana Aguiar - 09-01-2027.pdf`, e é
   esse nome (sem a extensão) que a ZapSign recebe como título do documento.
   verify: `npx jest --config jest.config.ts src/contracts/domain/contract-file-name.spec.ts`

## Decisões

- **O carimbo continua no download interno.** Ele existe para a dona não confundir uma
  via não aceita com a final; quem não pode vê-lo é a cliente, no documento de assinar.
- **Formatar no snapshot, não no layout.** O snapshot é o documento; o texto puro e o
  aceite público passam a mostrar o mesmo número formatado.
- **Sem posicionamento de assinatura na API.** A ZapSign anexa a página de assinaturas
  dela; aqui só reservamos o espaço no documento.

## Fora de escopo

- `signature_placements` / rubrica posicionada na API da ZapSign.
- Renomear contratos já enviados.
