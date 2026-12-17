-- Quick 261217-gsc: alerta de grupo sem contrato, com dispensa por grupo.
--
-- O grupo da noiva é o evento e nasce antes do contrato de propósito (o módulo
-- 'contratos' depende de 'eventos'), mas nada vigiava grupo que nunca ganhou
-- contrato: todos os ALERT_KINDS são dirigidos por contrato existente.
--
-- contract_not_required é a saída por grupo, não por organização: contrato em
-- papel de antes do sistema, ou evento que nunca terá contrato (debutante só
-- make). O motivo é livre e fica no histórico; createContract limpa os dois.

ALTER TABLE bridal_groups
  ADD COLUMN contract_not_required        boolean NOT NULL DEFAULT false,
  ADD COLUMN contract_not_required_reason varchar(120);

COMMENT ON COLUMN bridal_groups.contract_not_required IS
  'Evento dispensado de contrato no sistema (papel/avulso); silencia bridal_group_without_contract.';

-- Janela do alerta, configurável como os outros (0 = só o dia do evento).
ALTER TABLE contract_settings
  ADD COLUMN alert_group_without_contract_days integer NOT NULL DEFAULT 30;
