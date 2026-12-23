-- Condomínio e IPTU por mês, em centavos; só em tipos de imóvel com `fees`.
ALTER TABLE listings
  ADD COLUMN condo_fee integer CHECK (condo_fee > 0),
  ADD COLUMN iptu integer CHECK (iptu > 0);

CREATE FUNCTION sem_acento(t text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT AS $$
  SELECT lower(translate(t, 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ', 'AAAAAEEEEIIIIOOOOOUUUUCNaaaaaeeeeiiiiooooouuuucn'))
$$;
CREATE INDEX listings_neighborhood ON listings (sem_acento(neighborhood) text_pattern_ops) WHERE status = 'active';
