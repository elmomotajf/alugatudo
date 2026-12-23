ALTER TABLE users
  ADD COLUMN account_type text NOT NULL DEFAULT 'pf' CHECK (account_type IN ('pf', 'pj')),
  ADD COLUMN document text, -- só dígitos (CPF) ou alfanumérico (CNPJ); nulo apenas em contas anteriores a esta migration
  ADD COLUMN legal_name text, -- razão social; users.name é sempre o nome exibido
  ADD CONSTRAINT users_pj_completo CHECK (account_type = 'pf' OR (document IS NOT NULL AND legal_name IS NOT NULL));
ALTER TABLE users ALTER COLUMN account_type DROP DEFAULT;
CREATE UNIQUE INDEX users_document ON users (document);
