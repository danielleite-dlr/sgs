-- Histórico automático do negócio e cadência de follow-up (modelo Atimos).
-- 'system' = entrada gerada pelo sistema (etapa movida, responsável trocado, dados alterados…).
-- Não conta como contato: não mexe em last_interaction_at nem nas contagens de interações.
ALTER TABLE commercial_interactions DROP CONSTRAINT chk_ci_type;
ALTER TABLE commercial_interactions
  ADD CONSTRAINT chk_ci_type
    CHECK (type IN ('call','whatsapp','email','meeting','visit','other','system'));

-- Origem do lembrete: 'manual' (criado por alguém) ou 'auto' (cadência de follow-up).
ALTER TABLE commercial_reminders
  ADD COLUMN source VARCHAR(10) NOT NULL DEFAULT 'manual',
  ADD CONSTRAINT chk_cr_source CHECK (source IN ('manual','auto'));

-- Contagem da cadência: lembretes automáticos do negócio desde a entrada na etapa.
CREATE INDEX ix_cr_deal_source ON commercial_reminders (deal_id, source, created_at)
  WHERE source = 'auto';
