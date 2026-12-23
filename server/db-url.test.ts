import { expect, test } from "vitest";
import { connection } from "./db-url";

test("Supabase sempre cifrado, mesmo com sslmode na URL; outros bancos ficam como estão", () => {
  const c = connection("postgresql://postgres.abc:s3nha@aws-0-sa-east-1.pooler.supabase.com:6543/postgres?sslmode=require");
  expect(c).toEqual({ connectionString: "postgresql://postgres.abc:s3nha@aws-0-sa-east-1.pooler.supabase.com:6543/postgres", ssl: { rejectUnauthorized: false } });
  expect(connection("postgres://a:b@db.x.supabase.co/postgres", "CERT").ssl).toEqual({ ca: "CERT" });
  expect(connection("postgres://a:b@localhost:5433/x")).toEqual({ connectionString: "postgres://a:b@localhost:5433/x" });
});

test("explica os erros comuns sem mostrar a senha", () => {
  expect(() => connection("postgresql://postgres:[YOUR-PASSWORD]@h.pooler.supabase.com:6543/postgres")).toThrow("troque pela senha");
  expect(() => connection("postgresql://postgres:segredo#1@h:6543/postgres")).toThrow(/^(?!.*segredo).*inválida/);
});
