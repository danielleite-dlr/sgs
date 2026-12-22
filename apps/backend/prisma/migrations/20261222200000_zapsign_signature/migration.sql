-- Fase 16 — Assinatura eletrônica pela ZapSign.
--
-- Credencial por empresa: a usuária cola o token na tela de configurações. O token nunca
-- volta ao frontend (a query devolve só "configurado" e os 4 últimos caracteres), e o
-- webhook_secret é nosso, gerado aqui — a ZapSign não assina o callback com HMAC, então o
-- header secreto é o único controle de origem. Por isso ele não pode ser o token da API.
ALTER TABLE contract_settings
  ADD COLUMN zapsign_api_token     text,
  ADD COLUMN zapsign_sandbox       boolean NOT NULL DEFAULT true,
  ADD COLUMN zapsign_signer_name   varchar(160),
  ADD COLUMN zapsign_signer_email  varchar(160),
  ADD COLUMN zapsign_webhook_secret varchar(64);

COMMENT ON COLUMN contract_settings.zapsign_api_token IS
  'Token da API ZapSign da empresa. Nunca sai do backend; a API devolve só os 4 últimos.';
COMMENT ON COLUMN contract_settings.zapsign_sandbox IS
  'true = ambiente de testes da ZapSign: nada assinado ali tem valor jurídico.';
COMMENT ON COLUMN contract_settings.zapsign_webhook_secret IS
  'Segredo nosso, conferido no header do callback. Não é o token da API.';

-- Um envio para assinatura. Guarda a versão enviada: reenviar depois de editar o contrato
-- gera outro pedido, e o histórico de qual texto foi assinado não se perde.
CREATE TABLE contract_signature_requests (
  id              uuid PRIMARY KEY DEFAULT gen_uuid_v7(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  contract_id     uuid NOT NULL REFERENCES contracts(id),
  version_id      uuid NOT NULL REFERENCES contract_versions(id),
  provider        varchar(20) NOT NULL DEFAULT 'zapsign',
  doc_token       varchar(80) NOT NULL,
  status          varchar(20) NOT NULL DEFAULT 'pending',
  sandbox         boolean NOT NULL,
  -- O PDF assinado vem da ZapSign numa URL que expira em 60 minutos, então ele é baixado
  -- na hora do webhook e guardado aqui, como o papel timbrado já faz com os bytes.
  signed_file        bytea,
  signed_file_sha256 char(64),
  signed_file_size   integer,
  refused_reason  text,
  cancelled_at    timestamptz,
  created_by      uuid REFERENCES members(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_csr_status CHECK (status IN ('pending', 'signed', 'refused', 'cancelled')),
  CONSTRAINT uq_csr_doc_token UNIQUE (organization_id, doc_token)
);

CREATE INDEX ix_csr_org_contract ON contract_signature_requests (organization_id, contract_id, created_at DESC);

-- Um signatário do pedido. `sign_url` é o link que a tela mostra para copiar.
CREATE TABLE contract_signature_signers (
  id              uuid PRIMARY KEY DEFAULT gen_uuid_v7(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  request_id      uuid NOT NULL REFERENCES contract_signature_requests(id) ON DELETE CASCADE,
  party           varchar(16) NOT NULL,
  name            varchar(160) NOT NULL,
  email           varchar(160),
  signer_token    varchar(80) NOT NULL,
  sign_url        text NOT NULL,
  status          varchar(20) NOT NULL DEFAULT 'new',
  signed_at       timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_css_party CHECK (party IN ('contractor', 'studio')),
  CONSTRAINT uq_css_request_party UNIQUE (request_id, party)
);

CREATE INDEX ix_css_org_request ON contract_signature_signers (organization_id, request_id);

ALTER TABLE contract_signature_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE contract_signature_requests FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON contract_signature_requests
  USING (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid);

ALTER TABLE contract_signature_signers ENABLE ROW LEVEL SECURITY;
ALTER TABLE contract_signature_signers FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON contract_signature_signers
  USING (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sgs_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON contract_signature_requests TO sgs_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON contract_signature_signers TO sgs_app;
  END IF;
END
$$;
