-- Marco Civil da Internet, art. 15: registros de acesso guardados sob sigilo por 6 meses.
CREATE TABLE access_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  ip inet,
  port integer, -- porta de origem: com IP compartilhado (CGNAT), só ela distingue o assinante
  user_id uuid, -- sem chave estrangeira: o registro sobrevive à exclusão da conta até o prazo vencer
  action text NOT NULL,
  status smallint NOT NULL
);
CREATE INDEX access_logs_at ON access_logs (at);
CREATE INDEX access_logs_user ON access_logs (user_id, at);
ALTER TABLE access_logs ENABLE ROW LEVEL SECURITY;
