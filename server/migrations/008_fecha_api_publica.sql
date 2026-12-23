-- O site só fala com o banco pelo servidor. No Supabase, os papéis da API pública nascem com permissão em tudo e só a RLS os barra:
-- sem a permissão, esquecer a RLS em uma tabela nova deixa de expor os dados. Fora do Supabase estes papéis não existem.
DO $$
DECLARE papel text;
BEGIN
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    CONTINUE WHEN NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = papel);
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', papel);
    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', papel);
    EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', papel);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', papel);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', papel);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', papel);
  END LOOP;
END $$;
REVOKE EXECUTE ON FUNCTION sem_acento(text) FROM PUBLIC;
ALTER FUNCTION sem_acento(text) SET search_path = '';
