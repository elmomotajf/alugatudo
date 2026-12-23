-- Descartável: se o banco reiniciar mal, só zera a contagem. Por isso UNLOGGED, mais leve.
CREATE UNLOGGED TABLE rate_limits (
  key text PRIMARY KEY,
  hits integer NOT NULL,
  reset_at timestamptz NOT NULL
);
CREATE INDEX rate_limits_vencidos ON rate_limits (reset_at);
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;
