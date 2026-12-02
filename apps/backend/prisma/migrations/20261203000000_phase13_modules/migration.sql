-- Fase 13: módulos por grupo de empresa.
-- Grupos são configuração da plataforma (sem tenant, sem RLS); a exceção por
-- empresa é dado do tenant (RLS forçada). Nenhuma tabela de dados de módulo é
-- alterada: desligar módulo nunca apaga dado (D-03).

-- ─── A. Tabelas de plataforma ────────────────────────────────────────────────
CREATE TABLE company_groups (
  id          uuid PRIMARY KEY DEFAULT gen_uuid_v7(),
  name        varchar(80) NOT NULL,
  created_at  timestamptz(6) NOT NULL DEFAULT now(),
  updated_at  timestamptz(6) NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_company_groups_name ON company_groups (lower(name));

-- Só os módulos LIGADOS do grupo (linha ausente = desligado).
CREATE TABLE company_group_modules (
  group_id   uuid NOT NULL REFERENCES company_groups(id) ON DELETE CASCADE,
  module_id  varchar(30) NOT NULL,
  PRIMARY KEY (group_id, module_id)
);

-- ─── B. Exceção por empresa (tenant, RLS forçada) ────────────────────────────
-- Só guarda diferenças em relação ao grupo.
CREATE TABLE organization_module_overrides (
  organization_id     uuid NOT NULL REFERENCES organizations(id),
  module_id           varchar(30) NOT NULL,
  enabled             boolean NOT NULL,
  updated_by_user_id  uuid NULL,
  updated_at          timestamptz(6) NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, module_id)
);
ALTER TABLE organization_module_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_module_overrides FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON organization_module_overrides
  USING (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid);

-- ─── C. Seed da matriz (D-08/D-09) ───────────────────────────────────────────
INSERT INTO company_groups (id, name) VALUES
  ('01940000-0013-7000-8000-000000000001', 'Studio de noivas'),
  ('01940000-0013-7000-8000-000000000002', 'Salão de beleza'),
  ('01940000-0013-7000-8000-000000000003', 'Clínica de estética');

INSERT INTO company_group_modules (group_id, module_id)
  SELECT g.id, m FROM company_groups g
  CROSS JOIN unnest(ARRAY['comanda','financeiro','comissoes','produtos','pacotes']) AS m;

INSERT INTO company_group_modules (group_id, module_id)
  SELECT '01940000-0013-7000-8000-000000000001'::uuid, m
  FROM unnest(ARRAY['eventos','contratos','comercial']) AS m;

-- ─── D. organizations.group_id + backfill (D-10) ─────────────────────────────
-- Todas as empresas existentes ficam no Studio de noivas.
ALTER TABLE organizations ADD COLUMN group_id uuid NULL REFERENCES company_groups(id);
UPDATE organizations SET group_id = '01940000-0013-7000-8000-000000000001' WHERE group_id IS NULL;
ALTER TABLE organizations ALTER COLUMN group_id SET DEFAULT '01940000-0013-7000-8000-000000000001';
ALTER TABLE organizations ALTER COLUMN group_id SET NOT NULL;
CREATE INDEX ix_organizations_group ON organizations (group_id);

-- ─── E. Funções SECURITY DEFINER do admin ────────────────────────────────────
DROP FUNCTION IF EXISTS admin_list_clients(uuid);

CREATE FUNCTION admin_list_clients(p_admin_user_id uuid)
RETURNS TABLE (
  organization_id        uuid,
  trade_name             varchar(255),
  legal_name             varchar(255),
  email                  varchar(255),
  phone                  varchar(20),
  subdomain              varchar(63),
  segment                varchar(30),
  status                 varchar(20),
  created_at             timestamptz,
  owner_user_id          uuid,
  owner_name             varchar(255),
  owner_email            varchar(255),
  owner_last_login       timestamptz,
  owner_must_change_pwd  boolean,
  member_count           bigint,
  group_id               uuid,
  group_name             varchar(80),
  module_overrides       jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = p_admin_user_id AND u.is_platform_admin
  ) THEN
    RAISE EXCEPTION 'admin_list_clients: user % is not a platform admin', p_admin_user_id
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    o.id,
    o.trade_name,
    o.legal_name,
    o.email,
    o.phone,
    o.subdomain,
    o.segment,
    o.status,
    o.created_at,
    owner.user_id,
    owner_user.full_name,
    owner_user.email,
    owner_user.last_login_at,
    owner_user.must_change_password,
    (
      SELECT count(*) FROM members m2
      WHERE m2.organization_id = o.id AND m2.deleted_at IS NULL
    ),
    o.group_id,
    g.name,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object('moduleId', mo.module_id, 'enabled', mo.enabled) ORDER BY mo.module_id)
      FROM organization_module_overrides mo
      WHERE mo.organization_id = o.id
    ), '[]'::jsonb)
  FROM organizations o
  JOIN company_groups g ON g.id = o.group_id
  LEFT JOIN LATERAL (
    SELECT m.user_id
    FROM members m
    JOIN roles r ON r.id = m.role_id
    WHERE m.organization_id = o.id
      AND m.deleted_at IS NULL
      AND r.name = 'ADMIN'
    ORDER BY m.created_at
    LIMIT 1
  ) owner ON true
  LEFT JOIN users owner_user ON owner_user.id = owner.user_id
  ORDER BY o.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION admin_list_clients(uuid) FROM PUBLIC;

CREATE FUNCTION admin_list_groups(p_admin_user_id uuid)
RETURNS TABLE (
  id               uuid,
  name             varchar(80),
  enabled_modules  text[],
  org_count        bigint,
  created_at       timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = p_admin_user_id AND u.is_platform_admin
  ) THEN
    RAISE EXCEPTION 'admin_list_groups: user % is not a platform admin', p_admin_user_id
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    g.id,
    g.name,
    COALESCE((
      SELECT array_agg(gm.module_id::text ORDER BY gm.module_id)
      FROM company_group_modules gm
      WHERE gm.group_id = g.id
    ), '{}'::text[]),
    (SELECT count(*) FROM organizations o WHERE o.group_id = g.id),
    g.created_at
  FROM company_groups g
  ORDER BY g.created_at, g.name;
END;
$$;

REVOKE ALL ON FUNCTION admin_list_groups(uuid) FROM PUBLIC;

CREATE FUNCTION admin_group_orgs(p_admin_user_id uuid, p_group_id uuid)
RETURNS TABLE (
  organization_id  uuid,
  trade_name       varchar(255),
  module_overrides jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = p_admin_user_id AND u.is_platform_admin
  ) THEN
    RAISE EXCEPTION 'admin_group_orgs: user % is not a platform admin', p_admin_user_id
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    o.id,
    o.trade_name,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object('moduleId', mo.module_id, 'enabled', mo.enabled) ORDER BY mo.module_id)
      FROM organization_module_overrides mo
      WHERE mo.organization_id = o.id
    ), '[]'::jsonb)
  FROM organizations o
  WHERE o.group_id = p_group_id
  ORDER BY o.trade_name;
END;
$$;

REVOKE ALL ON FUNCTION admin_group_orgs(uuid, uuid) FROM PUBLIC;

-- Contagens de dado por módulo, para o aviso do admin antes de desligar (o dado
-- nunca é apagado).
CREATE FUNCTION admin_module_data_counts(p_admin_user_id uuid, p_org_ids uuid[])
RETURNS TABLE (
  organization_id  uuid,
  metric           text,
  total            bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = p_admin_user_id AND u.is_platform_admin
  ) THEN
    RAISE EXCEPTION 'admin_module_data_counts: user % is not a platform admin', p_admin_user_id
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT t.organization_id, t.metric, t.total FROM (
    SELECT c.organization_id, 'comandas_abertas'::text AS metric, count(*) AS total
      FROM comandas c WHERE c.organization_id = ANY(p_org_ids) AND c.status = 'open' GROUP BY c.organization_id
    UNION ALL
    SELECT c.organization_id, 'comandas', count(*)
      FROM comandas c WHERE c.organization_id = ANY(p_org_ids) AND c.status <> 'cancelled' GROUP BY c.organization_id
    UNION ALL
    SELECT x.organization_id, 'cash_movements', count(*)
      FROM cash_movements x WHERE x.organization_id = ANY(p_org_ids) GROUP BY x.organization_id
    UNION ALL
    SELECT x.organization_id, 'fixed_expenses', count(*)
      FROM fixed_expenses x WHERE x.organization_id = ANY(p_org_ids) GROUP BY x.organization_id
    UNION ALL
    SELECT x.organization_id, 'client_credit_movements', count(*)
      FROM client_credit_movements x WHERE x.organization_id = ANY(p_org_ids) GROUP BY x.organization_id
    UNION ALL
    SELECT x.organization_id, 'commission_records', count(*)
      FROM commission_records x WHERE x.organization_id = ANY(p_org_ids) GROUP BY x.organization_id
    UNION ALL
    SELECT x.organization_id, 'commission_rules', count(*)
      FROM commission_rules x WHERE x.organization_id = ANY(p_org_ids) AND x.deleted_at IS NULL GROUP BY x.organization_id
    UNION ALL
    SELECT x.organization_id, 'products', count(*)
      FROM products x WHERE x.organization_id = ANY(p_org_ids) AND x.deleted_at IS NULL GROUP BY x.organization_id
    UNION ALL
    SELECT x.organization_id, 'packages', count(*)
      FROM packages x WHERE x.organization_id = ANY(p_org_ids) AND x.deleted_at IS NULL GROUP BY x.organization_id
    UNION ALL
    SELECT x.organization_id, 'bridal_groups', count(*)
      FROM bridal_groups x WHERE x.organization_id = ANY(p_org_ids) GROUP BY x.organization_id
    UNION ALL
    SELECT x.organization_id, 'contracts', count(*)
      FROM contracts x WHERE x.organization_id = ANY(p_org_ids) GROUP BY x.organization_id
    UNION ALL
    SELECT x.organization_id, 'commercial_leads', count(*)
      FROM commercial_leads x WHERE x.organization_id = ANY(p_org_ids) AND x.deleted_at IS NULL GROUP BY x.organization_id
    UNION ALL
    SELECT x.organization_id, 'commercial_deals', count(*)
      FROM commercial_deals x WHERE x.organization_id = ANY(p_org_ids) AND x.deleted_at IS NULL GROUP BY x.organization_id
  ) t;
END;
$$;

REVOKE ALL ON FUNCTION admin_module_data_counts(uuid, uuid[]) FROM PUBLIC;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sgs_app') THEN
    GRANT EXECUTE ON FUNCTION admin_list_clients(uuid) TO sgs_app;
    GRANT EXECUTE ON FUNCTION admin_list_groups(uuid) TO sgs_app;
    GRANT EXECUTE ON FUNCTION admin_group_orgs(uuid, uuid) TO sgs_app;
    GRANT EXECUTE ON FUNCTION admin_module_data_counts(uuid, uuid[]) TO sgs_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON company_groups, company_group_modules, organization_module_overrides TO sgs_app;
  END IF;
END $$;
