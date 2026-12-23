import { attachDatabasePool } from "@vercel/functions";
import pg from "pg";
import { config } from "./config";
import { connection } from "./db-url";

export const pool = new pg.Pool({ ...connection(config.databaseUrl, process.env.DATABASE_CA), max: config.vercel ? 3 : 10, idleTimeoutMillis: config.vercel ? 5000 : 10_000 });
// Na Vercel, fecha as conexões ociosas antes de a função congelar.
if (config.vercel) attachDatabasePool(pool);
// Sem este ouvinte, uma conexão ociosa derrubada pelo banco encerra o processo.
pool.on("error", err => console.error("conexão ociosa com o banco caiu:", err.message));

export type Db = Pick<pg.PoolClient, "query">;

export async function rows<T>(sql: string, params: unknown[] = [], db: Db = pool): Promise<T[]> {
  return (await db.query(sql, params)).rows as T[];
}
export async function one<T>(sql: string, params: unknown[] = [], db: Db = pool): Promise<T | undefined> {
  return (await rows<T>(sql, params, db))[0];
}
export async function tx<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
