-- Fila de conversão para AVIF: a própria tabela de fotos é a fila, então apagar a foto já a tira dela.
ALTER TABLE images
  ADD COLUMN avif boolean NOT NULL DEFAULT false,
  ADD COLUMN avif_tries smallint NOT NULL DEFAULT 0,
  ADD COLUMN avif_next timestamptz NOT NULL DEFAULT now();
CREATE INDEX images_avif_queue ON images (avif_next) WHERE NOT avif;
