-- Quick 261222-cpg: pagamento de comissão à profissional.
--
-- O sistema calculava comissão (commission_records) e nunca soube pagá-la: não
-- havia como registrar que a profissional recebeu, nem o que sobrou em aberto.
--
-- Tabela própria, e não cash_movements, por dois motivos: aquele livro é de
-- entradas de cliente (comanda e contrato) e o financialSummary soma `received`
-- dele SEM filtrar kind — uma saída ali faria "Recebido" virar saldo e mudaria
-- em silêncio um número que a usuária já lê.
--
-- Estorno é linha nova apontando para a original (reverses_payment_id), como em
-- contract_payments: histórico de dinheiro não se reescreve.

CREATE TABLE commission_payments (
  id                  uuid PRIMARY KEY DEFAULT gen_uuid_v7(),
  organization_id     uuid NOT NULL REFERENCES organizations(id),
  member_id           uuid NOT NULL REFERENCES members(id),
  -- positivo no pagamento, negativo no estorno; a soma é o que foi pago de fato
  amount              numeric(12,2) NOT NULL CHECK (amount <> 0),
  -- data local do pagamento (o filtro da tela é por ela)
  paid_on             date NOT NULL,
  method              varchar(20) NOT NULL,
  note                text,
  reverses_payment_id uuid REFERENCES commission_payments(id),
  created_by          uuid REFERENCES members(id),
  created_at          timestamptz(6) NOT NULL DEFAULT now()
);

COMMENT ON TABLE commission_payments IS
  'Pagamento de comissão à profissional (261222-cpg). Soma por período = "Já pago"; em aberto = ganho - pago.';
COMMENT ON COLUMN commission_payments.amount IS
  'Positivo = pagamento; negativo = estorno (linha própria, com reverses_payment_id).';

CREATE INDEX ix_compay_org_member_paid ON commission_payments (organization_id, member_id, paid_on);
CREATE INDEX ix_compay_org_paid ON commission_payments (organization_id, paid_on);
-- um estorno por pagamento
CREATE UNIQUE INDEX uq_compay_reverses ON commission_payments (reverses_payment_id)
  WHERE reverses_payment_id IS NOT NULL;

ALTER TABLE commission_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE commission_payments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON commission_payments
  USING (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid);

-- ─── Permissão commissionPayment.write ────────────────────────────────────────
-- Quem paga é quem administra: Admin e Gerente, como em financial.expenseWrite.
-- A profissional continua só lendo o que recebe (commissionRecord.read).
DO $$
DECLARE
  v_admin uuid;
  v_manager uuid;
BEGIN
  SELECT id INTO v_admin FROM roles WHERE name='ADMIN' AND is_system=true LIMIT 1;
  SELECT id INTO v_manager FROM roles WHERE name='MANAGER' AND is_system=true LIMIT 1;

  INSERT INTO role_permissions (role_id, permission) VALUES
    (v_admin, 'commissionPayment.write'),
    (v_manager, 'commissionPayment.write')
  ON CONFLICT DO NOTHING;
END $$;

-- ─── Acesso do papel da aplicação ─────────────────────────────────────────────
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sgs_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON commission_payments TO sgs_app;
  END IF;
END $$;
