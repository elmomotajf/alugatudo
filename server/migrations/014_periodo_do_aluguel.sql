-- Quem confirma o negócio informa o período; enquanto ele não termina, o anúncio não pode ser excluído.
ALTER TABLE conversations
  ADD COLUMN rent_from date,
  ADD COLUMN rent_to date, -- dia da devolução, incluído
  ADD CONSTRAINT conversations_periodo CHECK ((rent_from IS NULL) = (rent_to IS NULL) AND rent_to >= rent_from);
-- Pedidos pendentes de antes não têm datas: quem propôs refaz.
UPDATE conversations SET deal_by = NULL WHERE deal_at IS NULL;
