-- quick 261224-exc: purge_bridal_group passa a apagar os pedidos de assinatura.
--
-- contract_signature_requests (fase 16) referencia contract_versions e contracts com
-- ON DELETE NO ACTION, e a função não os apagava: todo grupo cujo contrato tivesse ido
-- para a ZapSign recusava a exclusão definitiva com violação de chave estrangeira.
-- Mesma função de antes, com o DELETE novo antes de contract_versions.

CREATE OR REPLACE FUNCTION purge_bridal_group(p_group uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_org       uuid := nullif(current_setting('app.current_organization', true), '')::uuid;
  v_appts     uuid[];
  v_contracts uuid[];
  v_comandas  uuid[];
BEGIN
  IF v_org IS NULL THEN
    RAISE EXCEPTION 'tenant ausente';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM bridal_groups WHERE id = p_group AND organization_id = v_org) THEN
    RAISE EXCEPTION 'GROUP_NOT_FOUND';
  END IF;

  SELECT coalesce(array_agg(id), '{}') INTO v_appts
  FROM appointments WHERE organization_id = v_org AND bridal_group_id = p_group;
  SELECT coalesce(array_agg(id), '{}') INTO v_contracts
  FROM contracts WHERE organization_id = v_org AND bridal_group_id = p_group;

  SELECT coalesce(array_agg(DISTINCT x.cid), '{}') INTO v_comandas FROM (
    SELECT ci.comanda_id AS cid FROM comanda_items ci
      WHERE ci.organization_id = v_org
        AND (ci.appointment_id = ANY (v_appts) OR ci.contract_id = ANY (v_contracts))
    UNION
    SELECT a.comanda_id FROM appointments a
      WHERE a.organization_id = v_org AND a.id = ANY (v_appts) AND a.comanda_id IS NOT NULL
  ) x;

  IF EXISTS (
    SELECT 1 FROM comanda_items ci
    WHERE ci.organization_id = v_org AND ci.comanda_id = ANY (v_comandas)
      AND NOT (ci.appointment_id = ANY (v_appts) OR ci.contract_id = ANY (v_contracts))
  ) THEN
    RAISE EXCEPTION 'BRIDAL_SHARED_COMANDA';
  END IF;

  DELETE FROM commission_records WHERE organization_id = v_org AND comanda_id = ANY (v_comandas);
  DELETE FROM cash_movements
    WHERE organization_id = v_org
      AND (comanda_id = ANY (v_comandas) OR contract_id = ANY (v_contracts)
           OR appointment_id = ANY (v_appts));
  DELETE FROM client_credit_movements
    WHERE organization_id = v_org
      AND (comanda_id = ANY (v_comandas) OR appointment_id = ANY (v_appts));
  DELETE FROM comandas WHERE organization_id = v_org AND id = ANY (v_comandas);

  DELETE FROM contract_payments
    WHERE organization_id = v_org AND contract_id = ANY (v_contracts)
      AND reverses_payment_id IS NOT NULL;
  DELETE FROM contract_payments
    WHERE organization_id = v_org AND contract_id = ANY (v_contracts);
  DELETE FROM contract_acceptances WHERE organization_id = v_org AND contract_id = ANY (v_contracts);
  DELETE FROM contract_access_tokens WHERE organization_id = v_org AND contract_id = ANY (v_contracts);
  -- Fase 16: o pedido de assinatura aponta para a versão do contrato e não tem cascade;
  -- sem apagá-lo aqui, excluir um grupo que já foi para a ZapSign falhava com 23503
  -- (quick 261224-exc). Os signatários caem por cascade do pedido.
  DELETE FROM contract_signature_requests
    WHERE organization_id = v_org AND contract_id = ANY (v_contracts);
  DELETE FROM contract_versions WHERE organization_id = v_org AND contract_id = ANY (v_contracts);
  DELETE FROM contracts WHERE organization_id = v_org AND id = ANY (v_contracts);

  DELETE FROM appointments WHERE organization_id = v_org AND id = ANY (v_appts);
  DELETE FROM bridal_groups WHERE id = p_group AND organization_id = v_org;
END;
$$;
