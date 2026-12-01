-- Extensão do WhatsApp Web: um token por pessoa (membro) para a extensão falar com o SGS.
-- Só o hash SHA-256 fica no banco; o token aparece uma vez, na hora de gerar.
-- Um token ativo por membro (gerar de novo revoga o anterior).
CREATE TABLE commercial_extension_tokens (
  id              UUID           NOT NULL DEFAULT gen_uuid_v7(),
  organization_id UUID           NOT NULL,
  member_id       UUID           NOT NULL,
  token_hash      CHAR(64)       NOT NULL,
  token_prefix    VARCHAR(16)    NOT NULL,
  last_used_at    TIMESTAMPTZ(6) NULL,
  revoked_at      TIMESTAMPTZ(6) NULL,
  created_at      TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT pk_commercial_extension_tokens PRIMARY KEY (id),
  CONSTRAINT uq_cet_hash UNIQUE (token_hash),
  CONSTRAINT fk_cet_organization FOREIGN KEY (organization_id) REFERENCES organizations(id),
  CONSTRAINT fk_cet_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX uq_cet_member_active ON commercial_extension_tokens (member_id)
  WHERE revoked_at IS NULL;

ALTER TABLE commercial_extension_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE commercial_extension_tokens FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON commercial_extension_tokens
  USING (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid);
