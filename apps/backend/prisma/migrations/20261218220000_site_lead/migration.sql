-- Quick 261218-frm: formulário de contato do site institucional.
--
-- site_lead guarda quem pediu contato pelo site do Gestor Beauty. Essa pessoa
-- ainda não é salão nenhum: não tem organização, não tem usuário, não tem
-- módulo ligado. É um interessado na plataforma, não atividade de salão.
--
-- Sem RLS, como as outras tabelas de plataforma (users, company_groups,
-- platform_log): não há organização para a política filtrar, e quem lê é só o
-- painel de plataforma, atrás do PlatformAdminGuard.

CREATE TABLE site_lead (
  id          uuid PRIMARY KEY DEFAULT gen_uuid_v7(),
  full_name   varchar(120) NOT NULL,
  phone       varchar(40)  NOT NULL,
  -- Só dígitos, sem o 55 e sem o 9º dígito: mesma chave de commercial-phone.ts,
  -- para o painel conseguir juntar envios repetidos da mesma pessoa.
  phone_key   varchar(20)  NOT NULL,
  email       varchar(255) NOT NULL,
  segment     varchar(20)  NOT NULL,
  user_agent  varchar(255),
  created_at  timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT site_lead_segment_check
    CHECK (segment IN ('salao', 'estetica', 'esmalteria', 'noivas', 'outros'))
);

CREATE INDEX ix_site_lead_created ON site_lead (created_at DESC);
CREATE INDEX ix_site_lead_phone_key ON site_lead (phone_key);
CREATE INDEX ix_site_lead_email ON site_lead (email);

-- O que o visitante mandou não se corrige nem se apaga pelo app: o endpoint
-- público só insere. Mesma regra de platform_log.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sgs_app') THEN
    REVOKE UPDATE, DELETE ON site_lead FROM sgs_app;
  END IF;
END $$;
