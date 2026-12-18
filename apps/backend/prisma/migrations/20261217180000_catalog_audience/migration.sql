-- Quick 261217-pub: público do item do catálogo (noiva | debutante | social).
-- NULL = não definido, que é como todo pacote e serviço já existente começa.
ALTER TABLE packages ADD COLUMN IF NOT EXISTS audience varchar(12);
ALTER TABLE services ADD COLUMN IF NOT EXISTS audience varchar(12);

ALTER TABLE packages DROP CONSTRAINT IF EXISTS ck_packages_audience;
ALTER TABLE packages
  ADD CONSTRAINT ck_packages_audience
  CHECK (audience IS NULL OR audience IN ('noiva', 'debutante', 'social'));

ALTER TABLE services DROP CONSTRAINT IF EXISTS ck_services_audience;
ALTER TABLE services
  ADD CONSTRAINT ck_services_audience
  CHECK (audience IS NULL OR audience IN ('noiva', 'debutante', 'social'));
