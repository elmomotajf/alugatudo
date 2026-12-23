-- Tudo o que o anunciante muda fica registrado. Sem chave estrangeira para o anúncio: excluir não apaga o histórico.
CREATE TABLE listing_events (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  listing_id integer NOT NULL,
  user_id uuid REFERENCES users ON DELETE SET NULL,
  title text NOT NULL,
  action text NOT NULL CHECK (action IN ('created', 'edited', 'paused', 'resumed', 'deleted')),
  changes jsonb NOT NULL DEFAULT '[]', -- [{field, label, from, to}], já em texto para leitura
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX listing_events_anuncio ON listing_events (listing_id, id);
CREATE INDEX listing_events_pessoa ON listing_events (user_id, id);
ALTER TABLE listing_events ENABLE ROW LEVEL SECURITY;
