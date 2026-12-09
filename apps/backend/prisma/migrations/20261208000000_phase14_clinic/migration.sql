-- Fase 14: Clínica de estética — Prontuário e Anamnese.
-- A. tabelas; B. índices; C. RLS; D. triggers; E. permissões; F. módulos do grupo;
-- G. contagem de dado oculto no /admin.
--
-- Prontuário e anamnese são dado de saúde (LGPD art. 11): ficam atrás das
-- permissões clinical.* / anamnesis.* e dos módulos `prontuario` / `anamnese`.
-- FKs para members usam ON DELETE SET NULL para não quebrar purge_member: o
-- registro clínico sobrevive à saída da profissional que o escreveu.

-- ─── A. Tabelas ───────────────────────────────────────────────────────────────

-- Registro de atendimento clínico (evolução) da cliente.
CREATE TABLE clinical_records (
  id                     UUID           NOT NULL DEFAULT gen_uuid_v7(),
  organization_id        UUID           NOT NULL,
  client_id              UUID           NOT NULL,
  appointment_id         UUID           NULL,
  professional_member_id UUID           NULL,
  performed_at           TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  procedure_name         VARCHAR(160)   NOT NULL,
  notes                  TEXT           NULL,
  created_by             UUID           NULL,
  deleted_at             TIMESTAMPTZ(6) NULL,
  created_at             TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT pk_clinical_records PRIMARY KEY (id),
  CONSTRAINT fk_clr_organization FOREIGN KEY (organization_id) REFERENCES organizations(id),
  CONSTRAINT fk_clr_client FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
  CONSTRAINT fk_clr_appointment FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL,
  CONSTRAINT fk_clr_professional FOREIGN KEY (professional_member_id) REFERENCES members(id) ON DELETE SET NULL,
  CONSTRAINT fk_clr_created_by FOREIGN KEY (created_by) REFERENCES members(id) ON DELETE SET NULL,
  CONSTRAINT chk_clr_procedure CHECK (length(btrim(procedure_name)) >= 2)
);

-- Modelo de anamnese configurável pela clínica.
CREATE TABLE anamnesis_forms (
  id              UUID           NOT NULL DEFAULT gen_uuid_v7(),
  organization_id UUID           NOT NULL,
  name            VARCHAR(120)   NOT NULL,
  description     VARCHAR(300)   NULL,
  active          BOOLEAN        NOT NULL DEFAULT true,
  created_by      UUID           NULL,
  deleted_at      TIMESTAMPTZ(6) NULL,
  created_at      TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT pk_anamnesis_forms PRIMARY KEY (id),
  CONSTRAINT fk_af_organization FOREIGN KEY (organization_id) REFERENCES organizations(id),
  CONSTRAINT fk_af_created_by FOREIGN KEY (created_by) REFERENCES members(id) ON DELETE SET NULL,
  CONSTRAINT chk_af_name CHECK (length(btrim(name)) >= 2)
);

-- Pergunta do modelo. `options` só existe nas perguntas de escolha.
CREATE TABLE anamnesis_questions (
  id              UUID           NOT NULL DEFAULT gen_uuid_v7(),
  organization_id UUID           NOT NULL,
  form_id         UUID           NOT NULL,
  label           VARCHAR(300)   NOT NULL,
  help_text       VARCHAR(300)   NULL,
  kind            VARCHAR(20)    NOT NULL,
  required        BOOLEAN        NOT NULL DEFAULT false,
  position        INT            NOT NULL,
  options         JSONB          NOT NULL DEFAULT '[]'::jsonb,
  created_at      TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT pk_anamnesis_questions PRIMARY KEY (id),
  CONSTRAINT fk_aq_organization FOREIGN KEY (organization_id) REFERENCES organizations(id),
  CONSTRAINT fk_aq_form FOREIGN KEY (form_id) REFERENCES anamnesis_forms(id) ON DELETE CASCADE,
  CONSTRAINT chk_aq_label CHECK (length(btrim(label)) >= 2),
  CONSTRAINT chk_aq_kind CHECK (kind IN ('text','long_text','boolean','single_choice','multi_choice','number','date')),
  CONSTRAINT chk_aq_position CHECK (position >= 0),
  CONSTRAINT chk_aq_options CHECK (
    CASE WHEN kind IN ('single_choice','multi_choice')
      THEN jsonb_typeof(options) = 'array' AND jsonb_array_length(options) BETWEEN 2 AND 50
      ELSE options = '[]'::jsonb
    END
  )
);

-- Ficha respondida. Guarda o nome do modelo no momento: editar o modelo depois
-- não reescreve o que a cliente respondeu.
CREATE TABLE anamnesis_responses (
  id                  UUID           NOT NULL DEFAULT gen_uuid_v7(),
  organization_id     UUID           NOT NULL,
  form_id             UUID           NULL,
  client_id           UUID           NOT NULL,
  clinical_record_id  UUID           NULL,
  filled_by_member_id UUID           NULL,
  form_name_snapshot  VARCHAR(120)   NOT NULL,
  filled_at           TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  created_at          TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT pk_anamnesis_responses PRIMARY KEY (id),
  CONSTRAINT fk_ar_organization FOREIGN KEY (organization_id) REFERENCES organizations(id),
  CONSTRAINT fk_ar_form FOREIGN KEY (form_id) REFERENCES anamnesis_forms(id) ON DELETE SET NULL,
  CONSTRAINT fk_ar_client FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
  CONSTRAINT fk_ar_record FOREIGN KEY (clinical_record_id) REFERENCES clinical_records(id) ON DELETE SET NULL,
  CONSTRAINT fk_ar_filled_by FOREIGN KEY (filled_by_member_id) REFERENCES members(id) ON DELETE SET NULL
);

-- Resposta de uma pergunta. Snapshot do enunciado e do tipo pelo mesmo motivo.
-- `value` é JSON: string, número, booleano, data ISO ou lista de escolhas.
CREATE TABLE anamnesis_answers (
  id              UUID           NOT NULL DEFAULT gen_uuid_v7(),
  organization_id UUID           NOT NULL,
  response_id     UUID           NOT NULL,
  question_id     UUID           NULL,
  label_snapshot  VARCHAR(300)   NOT NULL,
  kind_snapshot   VARCHAR(20)    NOT NULL,
  position        INT            NOT NULL DEFAULT 0,
  value           JSONB          NOT NULL,
  created_at      TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  CONSTRAINT pk_anamnesis_answers PRIMARY KEY (id),
  CONSTRAINT fk_aa_organization FOREIGN KEY (organization_id) REFERENCES organizations(id),
  CONSTRAINT fk_aa_response FOREIGN KEY (response_id) REFERENCES anamnesis_responses(id) ON DELETE CASCADE,
  CONSTRAINT fk_aa_question FOREIGN KEY (question_id) REFERENCES anamnesis_questions(id) ON DELETE SET NULL,
  CONSTRAINT chk_aa_kind CHECK (kind_snapshot IN ('text','long_text','boolean','single_choice','multi_choice','number','date'))
);

-- ─── B. Índices ───────────────────────────────────────────────────────────────
CREATE INDEX ix_clr_org_client ON clinical_records (organization_id, client_id, performed_at DESC);
CREATE INDEX ix_clr_org_performed ON clinical_records (organization_id, performed_at DESC);
CREATE INDEX ix_clr_appointment ON clinical_records (appointment_id) WHERE appointment_id IS NOT NULL;

CREATE INDEX ix_af_org ON anamnesis_forms (organization_id);
CREATE UNIQUE INDEX uq_af_org_name ON anamnesis_forms (organization_id, lower(btrim(name)))
  WHERE deleted_at IS NULL;

CREATE INDEX ix_aq_form ON anamnesis_questions (form_id, position);
CREATE INDEX ix_aq_org ON anamnesis_questions (organization_id);

CREATE INDEX ix_ar_org_client ON anamnesis_responses (organization_id, client_id, filled_at DESC);
CREATE INDEX ix_ar_form ON anamnesis_responses (form_id) WHERE form_id IS NOT NULL;
CREATE INDEX ix_ar_record ON anamnesis_responses (clinical_record_id) WHERE clinical_record_id IS NOT NULL;

CREATE INDEX ix_aa_response ON anamnesis_answers (response_id, position);
CREATE INDEX ix_aa_org ON anamnesis_answers (organization_id);

-- ─── C. RLS (forçada em todas) ────────────────────────────────────────────────
ALTER TABLE clinical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical_records FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON clinical_records
  USING (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid);

ALTER TABLE anamnesis_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE anamnesis_forms FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON anamnesis_forms
  USING (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid);

ALTER TABLE anamnesis_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE anamnesis_questions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON anamnesis_questions
  USING (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid);

ALTER TABLE anamnesis_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE anamnesis_responses FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON anamnesis_responses
  USING (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid);

ALTER TABLE anamnesis_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE anamnesis_answers FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON anamnesis_answers
  USING (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid)
  WITH CHECK (organization_id = nullif(current_setting('app.current_organization', true), '')::uuid);

-- ─── D. Triggers de updated_at ────────────────────────────────────────────────
CREATE TRIGGER trg_clinical_records_updated_at BEFORE UPDATE ON clinical_records
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();
CREATE TRIGGER trg_anamnesis_forms_updated_at BEFORE UPDATE ON anamnesis_forms
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();
CREATE TRIGGER trg_anamnesis_questions_updated_at BEFORE UPDATE ON anamnesis_questions
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();
CREATE TRIGGER trg_anamnesis_responses_updated_at BEFORE UPDATE ON anamnesis_responses
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();
CREATE TRIGGER trg_anamnesis_answers_updated_at BEFORE UPDATE ON anamnesis_answers
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- ─── E. Permissões clinical.* / anamnesis.* ───────────────────────────────────
-- Atendente fica fora: dado de saúde só para quem atende (princípio da
-- necessidade, LGPD art. 6º III). Profissional registra e preenche, mas não
-- edita os modelos (anamnesis.manage).
DO $$
DECLARE
  v_admin uuid;
  v_manager uuid;
  v_professional uuid;
BEGIN
  SELECT id INTO v_admin FROM roles WHERE name='ADMIN' AND is_system=true LIMIT 1;
  SELECT id INTO v_manager FROM roles WHERE name='MANAGER' AND is_system=true LIMIT 1;
  SELECT id INTO v_professional FROM roles WHERE name='PROFESSIONAL' AND is_system=true LIMIT 1;

  INSERT INTO role_permissions (role_id, permission) VALUES
    (v_admin, 'clinical.read'),
    (v_admin, 'clinical.write'),
    (v_admin, 'anamnesis.read'),
    (v_admin, 'anamnesis.write'),
    (v_admin, 'anamnesis.manage'),
    (v_manager, 'clinical.read'),
    (v_manager, 'clinical.write'),
    (v_manager, 'anamnesis.read'),
    (v_manager, 'anamnesis.write'),
    (v_manager, 'anamnesis.manage'),
    (v_professional, 'clinical.read'),
    (v_professional, 'clinical.write'),
    (v_professional, 'anamnesis.read'),
    (v_professional, 'anamnesis.write')
  ON CONFLICT DO NOTHING;
END $$;

-- ─── F. Módulos ligados no grupo "Clínica de estética" ────────────────────────
-- Só nesse grupo: Studio de noivas e Salão de beleza seguem sem as telas.
INSERT INTO company_group_modules (group_id, module_id)
  SELECT '01940000-0013-7000-8000-000000000003'::uuid, m
  FROM unnest(ARRAY['prontuario','anamnese']) AS m
ON CONFLICT DO NOTHING;

-- ─── G. Contagem de dado oculto (preview do /admin) ───────────────────────────
-- Recria a função da fase 13 somando prontuários e fichas de anamnese.
CREATE OR REPLACE FUNCTION admin_module_data_counts(p_admin_user_id uuid, p_org_ids uuid[])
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
    UNION ALL
    SELECT x.organization_id, 'clinical_records', count(*)
      FROM clinical_records x WHERE x.organization_id = ANY(p_org_ids) AND x.deleted_at IS NULL GROUP BY x.organization_id
    UNION ALL
    SELECT x.organization_id, 'anamnesis_responses', count(*)
      FROM anamnesis_responses x WHERE x.organization_id = ANY(p_org_ids) GROUP BY x.organization_id
    UNION ALL
    SELECT x.organization_id, 'anamnesis_forms', count(*)
      FROM anamnesis_forms x WHERE x.organization_id = ANY(p_org_ids) AND x.deleted_at IS NULL GROUP BY x.organization_id
  ) t;
END $$;

REVOKE ALL ON FUNCTION admin_module_data_counts(uuid, uuid[]) FROM PUBLIC;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sgs_app') THEN
    GRANT EXECUTE ON FUNCTION admin_module_data_counts(uuid, uuid[]) TO sgs_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      clinical_records, anamnesis_forms, anamnesis_questions,
      anamnesis_responses, anamnesis_answers TO sgs_app;
  END IF;
END $$;
