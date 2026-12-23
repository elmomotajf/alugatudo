CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE regions (
  id text PRIMARY KEY,
  uf char(2) NOT NULL,
  ddd char(2) NOT NULL,
  name text NOT NULL
);
CREATE INDEX regions_uf ON regions (uf);

CREATE TABLE cities (
  id integer PRIMARY KEY, -- código do IBGE
  name text NOT NULL,
  region_id text NOT NULL REFERENCES regions
);
CREATE INDEX cities_region ON cities (region_id);

-- Preços em centavos. Cada período é opcional; ao menos um é obrigatório.
CREATE TABLE listings (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  category text NOT NULL,
  subcategory text NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  attrs jsonb NOT NULL DEFAULT '{}',
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  price_hour integer CHECK (price_hour > 0),
  price_day integer CHECK (price_day > 0),
  price_week integer CHECK (price_week > 0),
  price_month integer CHECK (price_month > 0),
  deposit integer CHECK (deposit > 0),
  delivery boolean NOT NULL DEFAULT false,
  city_id integer NOT NULL REFERENCES cities,
  zone text,
  neighborhood text NOT NULL,
  cep text,
  phone text, -- nulo: contato só pelo chat
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  search_text text NOT NULL, -- sem acentos; preenchido pela aplicação
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('portuguese', search_text)) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (coalesce(price_hour, price_day, price_week, price_month) IS NOT NULL)
);
CREATE INDEX listings_recent ON listings (created_at DESC, id DESC) WHERE status = 'active';
CREATE INDEX listings_category ON listings (category, subcategory) WHERE status = 'active';
CREATE INDEX listings_city ON listings (city_id) WHERE status = 'active';
CREATE INDEX listings_user ON listings (user_id);
CREATE INDEX listings_tsv ON listings USING gin (tsv);

-- A foto sobe antes de o anúncio existir; listing_id nulo = rascunho, limpo após 24h.
CREATE TABLE images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  listing_id integer REFERENCES listings ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  key text NOT NULL,
  thumb_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX images_listing ON images (listing_id, position);
CREATE INDEX images_drafts ON images (created_at) WHERE listing_id IS NULL;

CREATE TABLE favorites (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  listing_id integer NOT NULL REFERENCES listings ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, listing_id)
);
CREATE INDEX favorites_listing ON favorites (listing_id);

CREATE TABLE conversations (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  listing_id integer NOT NULL REFERENCES listings ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  renter_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  UNIQUE (listing_id, renter_id),
  CHECK (owner_id <> renter_id)
);
CREATE INDEX conversations_owner ON conversations (owner_id);
CREATE INDEX conversations_renter ON conversations (renter_id);

CREATE TABLE messages (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversation_id integer NOT NULL REFERENCES conversations ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  body text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_conversation ON messages (conversation_id, id);

-- Se o banco for um Supabase, a API pública dele não pode enxergar estas tabelas.
-- O app conecta como dono e não é afetado.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE images ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
