-- Quem propôs e ainda não viu a resposta: com deal_at, o outro confirmou; sem, recusou. Limpo quando a pessoa abre a conversa.
ALTER TABLE conversations ADD COLUMN deal_notice uuid REFERENCES users ON DELETE SET NULL;
