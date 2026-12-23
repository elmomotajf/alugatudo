ALTER TABLE users ADD COLUMN email_verified_at timestamptz;

-- O link vale para o e-mail da época: trocar o e-mail invalida os links antigos.
CREATE TABLE email_confirmations (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX email_confirmations_user ON email_confirmations (user_id, created_at);
ALTER TABLE email_confirmations ENABLE ROW LEVEL SECURITY;
