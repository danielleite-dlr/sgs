-- Quick 261217-exc: excluir comanda = cancelar (soft delete).
-- O status 'cancelled' e as colunas cancelled_at / cancel_reason já existem desde a fase 3
-- (só eram preenchidos pelo cancelamento de agendamento), então aqui só entra a permissão.

-- Permissão nova "Excluir comanda": Administrador e Gerente (mesmo nível de comanda.reopen).
-- Atendente só por ajuste de acesso (item "Comandas" ganho por pessoa).
DO $$
DECLARE v_admin uuid; v_manager uuid;
BEGIN
  SELECT id INTO v_admin   FROM roles WHERE name = 'ADMIN'   AND is_system = true LIMIT 1;
  SELECT id INTO v_manager FROM roles WHERE name = 'MANAGER' AND is_system = true LIMIT 1;
  INSERT INTO role_permissions (role_id, permission) VALUES
    (v_admin, 'comanda.delete'), (v_manager, 'comanda.delete')
  ON CONFLICT DO NOTHING;
END $$;
