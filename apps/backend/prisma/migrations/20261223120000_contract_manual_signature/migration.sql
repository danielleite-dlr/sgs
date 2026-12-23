-- Contrato assinado fora do sistema.
--
-- Antes da ZapSign, muito contrato foi assinado no papel. Esses ficam presos em rascunho
-- ou aguardando aceite, não entram na Previsão de caixa (que só conta contrato ativo) e
-- não têm como ser corrigidos pela tela.
--
-- A marcação manual NÃO cria registro em contract_acceptances: aquela tabela guarda a
-- prova de um aceite eletrônico (IP, navegador, CPF digitado, hash do texto), e inventar
-- esses dados seria registrar como eletrônico um aceite que foi em papel. O contrato
-- passa a dizer de onde veio o aceite, e quem marcou responde pela marcação.
ALTER TABLE contracts
  ADD COLUMN acceptance_source       text,
  ADD COLUMN manual_signature_note   text,
  ADD COLUMN manual_signature_by     uuid;

-- Quem já tinha aceite antes desta coluna existir aceitou pelo link público.
UPDATE contracts SET acceptance_source = 'online' WHERE accepted_at IS NOT NULL;

COMMENT ON COLUMN contracts.acceptance_source IS
  'De onde veio o aceite: online (link público), zapsign (assinatura eletrônica) ou manual (assinado fora do sistema). NULL = ainda sem aceite.';
COMMENT ON COLUMN contracts.manual_signature_note IS
  'Observação de quem marcou como assinado fora do sistema (ex.: "assinado em papel no atendimento").';
COMMENT ON COLUMN contracts.manual_signature_by IS
  'Membro que marcou o contrato como assinado fora do sistema.';
