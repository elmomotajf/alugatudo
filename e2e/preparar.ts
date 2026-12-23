import { pool } from "../server/db";
import { migrate } from "../server/migrate";
import { seed } from "../server/seed";

const name = new URL(process.env.DATABASE_URL!).pathname.slice(1);
if (!name.endsWith("_test")) throw new Error(`Recusado: os testes apagam o banco inteiro e "${name}" não termina em _test.`);
await pool.query("DROP SCHEMA public CASCADE");
await pool.query("CREATE SCHEMA public");
await migrate();
await seed();
await pool.end();
