import type { PoolConfig } from "pg";

/**
 * O Supabase assina o certificado com autoridade própria, que o Node não conhece. A conexão vai sempre cifrada;
 * para também conferir a identidade do servidor, cole o certificado (Database Settings > SSL) em DATABASE_CA.
 */
export function connection(url: string, ca?: string): PoolConfig {
  let u: URL;
  try { u = new URL(url); } catch { throw new Error("DATABASE_URL inválida. Se a senha tem símbolos como @ # / ?, troque por uma só com letras e números."); }
  if (/YOUR-.*PASSWORD/i.test(decodeURIComponent(u.password))) throw new Error("DATABASE_URL ainda está com [YOUR-PASSWORD]: troque pela senha do banco.");
  if (!/\.supabase\.(com|co)$/.test(u.hostname)) return { connectionString: url };
  // sslmode na URL passaria por cima da configuração abaixo.
  u.searchParams.delete("sslmode");
  return { connectionString: u.href, ssl: ca ? { ca } : { rejectUnauthorized: false } };
}
