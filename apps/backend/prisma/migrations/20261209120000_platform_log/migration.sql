-- Quick 261209-log: tela de logs no painel de plataforma.
--
-- platform_log guarda o que NÃO é atividade de salão: exceção do backend, quebra
-- na tela do usuário e evento de sessão (login ok/falho). A atividade do salão
-- continua no audit_log, que é ledger append-only por organização.
--
-- Sem RLS, como as outras tabelas de plataforma (users, company_groups): a linha
-- pode não ter organização nenhuma (login falho não sabe o salão), e quem lê é
-- só o painel de plataforma, atrás do PlatformAdminGuard.

CREATE TABLE platform_log (
  id              uuid PRIMARY KEY DEFAULT gen_uuid_v7(),
  kind            varchar(20)  NOT NULL,
  organization_id uuid         REFERENCES organizations(id) ON DELETE SET NULL,
  user_id         uuid         REFERENCES users(id) ON DELETE SET NULL,
  actor_email     varchar(255),
  code            varchar(60),
  operation       varchar(120),
  message         text         NOT NULL,
  stack           text,
  request_id      varchar(64),
  url             text,
  user_agent      varchar(255),
  metadata        jsonb        NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT platform_log_kind_check
    CHECK (kind IN ('server_error', 'client_error', 'auth'))
);

CREATE INDEX ix_platform_log_created ON platform_log (created_at DESC);
CREATE INDEX ix_platform_log_kind_created ON platform_log (kind, created_at DESC);
CREATE INDEX ix_platform_log_org_created ON platform_log (organization_id, created_at DESC);

-- Log não se reescreve: o app insere e lê, nunca corrige. A limpeza por idade
-- (90 dias) roda pelo owner das migrations, não pelo sgs_app.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sgs_app') THEN
    REVOKE UPDATE ON platform_log FROM sgs_app;
  END IF;
END $$;

-- ─── admin_list_audit: atividade dos salões para o painel de plataforma ──────
--
-- audit_log tem RLS FORCE, então nem o owner lê sem app.current_organization.
-- SECURITY DEFINER com a checagem de platform admin por dentro é o mesmo padrão
-- de admin_list_clients: a permissão é conferida no banco, a cada chamada.

CREATE OR REPLACE FUNCTION admin_list_audit(
  p_admin_user_id uuid,
  p_org           uuid    DEFAULT NULL,
  p_from          timestamptz DEFAULT NULL,
  p_to            timestamptz DEFAULT NULL,
  p_action        text    DEFAULT NULL,
  p_search        text    DEFAULT NULL,
  p_limit         int     DEFAULT 50,
  p_offset        int     DEFAULT 0
)
RETURNS TABLE (
  id               uuid,
  organization_id  uuid,
  organization_name varchar(255),
  actor_member_id  uuid,
  actor_name       varchar(255),
  action           varchar(60),
  entity_type      varchar(40),
  entity_id        uuid,
  reason           text,
  metadata         jsonb,
  created_at       timestamptz,
  total_count      bigint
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
    RAISE EXCEPTION 'admin_list_audit: user % is not a platform admin', p_admin_user_id
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH filtrado AS (
    SELECT a.*
    FROM audit_log a
    WHERE (p_org    IS NULL OR a.organization_id = p_org)
      AND (p_from   IS NULL OR a.created_at >= p_from)
      AND (p_to     IS NULL OR a.created_at <  p_to)
      AND (p_action IS NULL OR a.action = p_action)
      AND (
        p_search IS NULL
        OR a.action ILIKE '%' || p_search || '%'
        OR a.entity_type ILIKE '%' || p_search || '%'
        OR COALESCE(a.reason, '') ILIKE '%' || p_search || '%'
      )
  )
  SELECT
    f.id,
    f.organization_id,
    o.trade_name,
    f.actor_member_id,
    m.display_name,
    f.action,
    f.entity_type,
    f.entity_id,
    f.reason,
    f.metadata,
    f.created_at,
    (SELECT count(*) FROM filtrado) AS total_count
  FROM filtrado f
  LEFT JOIN organizations o ON o.id = f.organization_id
  LEFT JOIN members m       ON m.id = f.actor_member_id
  ORDER BY f.created_at DESC, f.id DESC
  LIMIT greatest(1, least(p_limit, 200))
  OFFSET greatest(0, p_offset);
END $$;

-- ─── admin_list_audit_actions: ações distintas, para montar o filtro ─────────
CREATE OR REPLACE FUNCTION admin_list_audit_actions(p_admin_user_id uuid)
RETURNS TABLE (action varchar(60))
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
    RAISE EXCEPTION 'admin_list_audit_actions: user % is not a platform admin', p_admin_user_id
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT DISTINCT a.action FROM audit_log a ORDER BY a.action;
END $$;
