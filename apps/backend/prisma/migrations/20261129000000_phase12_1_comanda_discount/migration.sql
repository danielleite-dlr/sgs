-- Fase 12.1: desconto no agendamento levado à comanda.
-- Parcela do desconto por item: total = unit_price * quantity - discount_amount (D-01).
-- list_unit_price NÃO muda: a comissão continua sobre o preço cheio (D-02).
ALTER TABLE comanda_items
  ADD COLUMN discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD CONSTRAINT chk_comanda_items_discount
    CHECK (discount_amount >= 0 AND discount_amount <= unit_price * quantity);

-- Estado ATUAL do desconto da comanda (tudo ou nada). R$ resolvido = SUM(items.discount_amount).
ALTER TABLE comandas
  ADD COLUMN discount_type   VARCHAR(10)    NULL,
  ADD COLUMN discount_value  NUMERIC(12,2)  NULL,
  ADD COLUMN discount_reason TEXT           NULL,
  ADD COLUMN discount_by     UUID           NULL REFERENCES members(id) ON DELETE SET NULL,
  ADD COLUMN discount_at     TIMESTAMPTZ(6) NULL,
  ADD CONSTRAINT chk_comandas_discount CHECK (
    (discount_type IS NULL AND discount_value IS NULL AND discount_reason IS NULL
       AND discount_by IS NULL AND discount_at IS NULL)
    OR (discount_type IN ('percent','amount') AND discount_value > 0
       AND discount_reason IS NOT NULL AND discount_at IS NOT NULL)
  );

-- Histórico append-only (D-04): granted | changed | removed.
CREATE TABLE comanda_discount_events (
  id               UUID NOT NULL DEFAULT gen_uuid_v7(),
  organization_id  UUID NOT NULL,
  comanda_id       UUID NOT NULL,
  action           VARCHAR(10) NOT NULL,
  discount_type    VARCHAR(10) NULL,
  discount_value   NUMERIC(12,2) NULL,
  amount           NUMERIC(12,2) NOT NULL DEFAULT 0,
  reason           TEXT NOT NULL,
  actor_member_id  UUID NULL,
  created_at       TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT pk_comanda_discount_events PRIMARY KEY (id),
  CONSTRAINT fk_cde_organization FOREIGN KEY (organization_id) REFERENCES organizations(id),
  CONSTRAINT fk_cde_comanda FOREIGN KEY (comanda_id) REFERENCES comandas(id) ON DELETE CASCADE,
  CONSTRAINT fk_cde_actor FOREIGN KEY (actor_member_id) REFERENCES members(id) ON DELETE SET NULL,
  CONSTRAINT chk_cde_action CHECK (action IN ('granted','changed','removed')),
  CONSTRAINT chk_cde_type CHECK (discount_type IS NULL OR discount_type IN ('percent','amount'))
);
CREATE INDEX ix_cde_comanda ON comanda_discount_events (comanda_id, created_at);
ALTER TABLE comanda_discount_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE comanda_discount_events FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON comanda_discount_events
  USING (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sgs_app') THEN
    REVOKE UPDATE, DELETE ON comanda_discount_events FROM sgs_app;
  END IF;
END $$;

-- Permissão nova "Conceder desconto" (D-03): Administrador e Gerente; Atendente só por ajuste.
DO $$
DECLARE v_admin uuid; v_manager uuid;
BEGIN
  SELECT id INTO v_admin   FROM roles WHERE name = 'ADMIN'   AND is_system = true LIMIT 1;
  SELECT id INTO v_manager FROM roles WHERE name = 'MANAGER' AND is_system = true LIMIT 1;
  INSERT INTO role_permissions (role_id, permission) VALUES
    (v_admin, 'comanda.discount'), (v_manager, 'comanda.discount')
  ON CONFLICT DO NOTHING;
END $$;
