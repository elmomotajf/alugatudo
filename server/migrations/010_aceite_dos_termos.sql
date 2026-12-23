-- Contas anteriores ficam sem versão: concordaram pelo aviso da tela, sem registro próprio.
ALTER TABLE users ADD COLUMN terms_version text, ADD COLUMN terms_accepted_at timestamptz;
