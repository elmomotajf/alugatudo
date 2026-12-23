-- O banco guarda só o hash do token enviado por e-mail.
CREATE TABLE password_resets (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX password_resets_user ON password_resets (user_id);

ALTER TABLE users
  ADD COLUMN is_admin boolean NOT NULL DEFAULT false, -- só muda por `pnpm admin`, nunca pela API
  ADD COLUMN suspended_reason text; -- preenchido = conta suspensa

-- 'removed' é da moderação: o dono não consegue reativar.
ALTER TABLE listings DROP CONSTRAINT listings_status_check;
ALTER TABLE listings
  ADD CONSTRAINT listings_status_check CHECK (status IN ('active', 'paused', 'removed')),
  ADD COLUMN removed_reason text,
  ADD CONSTRAINT listings_removed_com_motivo CHECK ((status = 'removed') = (removed_reason IS NOT NULL));

CREATE TABLE reports (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('listing', 'conversation')),
  reporter_id uuid REFERENCES users ON DELETE SET NULL,
  reported_id uuid REFERENCES users ON DELETE SET NULL,
  -- Em denúncia de conversa, só quando o denunciado é o dono do anúncio.
  listing_id integer REFERENCES listings ON DELETE SET NULL,
  conversation_id integer REFERENCES conversations ON DELETE SET NULL,
  reason text NOT NULL,
  details text NOT NULL,
  evidence text NOT NULL, -- cópia do que foi denunciado: editar ou excluir depois não apaga a prova
  outcome text CHECK (outcome IN ('dismissed', 'listing_removed', 'user_suspended')), -- nulo = aberta
  resolved_at timestamptz,
  resolved_by uuid REFERENCES users ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((outcome IS NULL) = (resolved_at IS NULL))
);
-- Uma denúncia aberta por pessoa e alvo.
CREATE UNIQUE INDEX reports_anuncio_unico ON reports (reporter_id, listing_id) WHERE outcome IS NULL AND kind = 'listing';
CREATE UNIQUE INDEX reports_conversa_unica ON reports (reporter_id, conversation_id) WHERE outcome IS NULL AND kind = 'conversation';
CREATE INDEX reports_abertas ON reports (id) WHERE outcome IS NULL;
CREATE INDEX reports_resolvidas ON reports (resolved_at) WHERE outcome IS NOT NULL;
CREATE INDEX reports_denunciado ON reports (reported_id);
CREATE INDEX reports_anuncio ON reports (listing_id);
CREATE INDEX reports_conversa ON reports (conversation_id);

ALTER TABLE password_resets ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
