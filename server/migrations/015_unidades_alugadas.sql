-- Quantas unidades saíram em cada aluguel. O disponível é calculado: total do anúncio menos o que está alugado.
ALTER TABLE conversations ADD COLUMN rent_units integer NOT NULL DEFAULT 1 CHECK (rent_units > 0);
CREATE INDEX conversations_alugados ON conversations (listing_id, rent_to) WHERE deal_at IS NOT NULL;
