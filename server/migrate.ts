import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { REGIONS } from "../shared/regions";
import cities from "./data/cities.json";
import { pool, rows, tx } from "./db";

/** Aplica os .sql pendentes de server/migrations, em ordem, e sincroniza regiões e cidades. */
export async function migrate() {
  const dir = path.resolve("server/migrations");
  await tx(async db => {
    // Dois deploys simultâneos não podem migrar ao mesmo tempo.
    await db.query("SELECT pg_advisory_xact_lock(727001)");
    await db.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
    // No Supabase, sem isto a chave pública do projeto poderia mexer nesta tabela.
    await db.query("ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY");
    const done = new Set((await rows<{ name: string }>("SELECT name FROM schema_migrations", [], db)).map(r => r.name));
    for (const name of fs.readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) {
      if (done.has(name)) continue;
      await db.query(fs.readFileSync(path.join(dir, name), "utf8"));
      await db.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
      console.log("migration aplicada:", name);
    }
    await db.query(
      `INSERT INTO regions (id, uf, ddd, name) SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[])
       ON CONFLICT (id) DO UPDATE SET name = excluded.name`,
      [REGIONS.map(r => r.id), REGIONS.map(r => r.uf), REGIONS.map(r => r.ddd), REGIONS.map(r => r.name)]);
    await db.query(
      `INSERT INTO cities (id, name, region_id) SELECT * FROM unnest($1::int[], $2::text[], $3::text[])
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, region_id = excluded.region_id`,
      [cities.map(c => c[0]), cities.map(c => c[1]), cities.map(c => c[2])]);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await migrate();
  await pool.end();
}
