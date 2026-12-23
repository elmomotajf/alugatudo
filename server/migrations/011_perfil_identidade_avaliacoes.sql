ALTER TABLE users ADD COLUMN bio text, ADD COLUMN identity_verified_at timestamptz;

-- Foto pequena (320 px), guardada aqui para funcionar sem depender do R2.
CREATE TABLE user_photos (
  user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  version uuid NOT NULL DEFAULT gen_random_uuid(),
  data bytea NOT NULL
);

-- Documento e selfie nunca vão para o R2, que é público. As duas colunas são esvaziadas na decisão.
CREATE TABLE identity_checks (
  user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'approved', 'rejected')),
  document bytea,
  selfie bytea,
  note text, -- motivo da recusa, que a pessoa lê
  updated_at timestamptz NOT NULL DEFAULT now(),
  consent_at timestamptz,
  resolved_by uuid REFERENCES users ON DELETE SET NULL,
  CHECK (status NOT IN ('approved', 'rejected') OR (document IS NULL AND selfie IS NULL)),
  CHECK (status <> 'pending' OR (document IS NOT NULL AND selfie IS NOT NULL AND consent_at IS NOT NULL))
);
CREATE INDEX identity_checks_fila ON identity_checks (status, updated_at);

-- Negócio fechado: um lado propõe, o outro confirma. Só então os dois podem se avaliar.
ALTER TABLE conversations
  ADD COLUMN deal_by uuid REFERENCES users ON DELETE SET NULL,
  ADD COLUMN deal_at timestamptz;

-- Excluir o anúncio apaga a conversa, mas não a avaliação: senão bastaria isso para sumir com uma nota ruim.
CREATE TABLE reviews (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversation_id integer REFERENCES conversations ON DELETE SET NULL,
  author_id uuid REFERENCES users ON DELETE SET NULL,
  subject_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  as_owner boolean NOT NULL, -- true: quem recebeu a nota era o anunciante
  listing_title text NOT NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, author_id)
);
CREATE INDEX reviews_subject ON reviews (subject_id, id DESC);
CREATE INDEX reviews_author ON reviews (author_id);

ALTER TABLE reports ADD COLUMN review_id integer REFERENCES reviews ON DELETE SET NULL;
ALTER TABLE reports DROP CONSTRAINT reports_kind_check, DROP CONSTRAINT reports_outcome_check;
ALTER TABLE reports
  ADD CONSTRAINT reports_kind_check CHECK (kind IN ('listing', 'conversation', 'review', 'profile')),
  ADD CONSTRAINT reports_outcome_check CHECK (outcome IN ('dismissed', 'listing_removed', 'review_removed', 'user_suspended'));
CREATE UNIQUE INDEX reports_avaliacao_unica ON reports (reporter_id, review_id) WHERE outcome IS NULL AND kind = 'review';
CREATE UNIQUE INDEX reports_perfil_unico ON reports (reporter_id, reported_id) WHERE outcome IS NULL AND kind = 'profile';
CREATE INDEX reports_avaliacao ON reports (review_id);

ALTER TABLE user_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
