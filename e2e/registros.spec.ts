import { expect, test } from "@playwright/test";
import pg from "pg";
import { criarConta, publicar } from "./apoio";

const url = process.env.E2E_DATABASE_URL ?? "postgres://alugatudo:alugatudo@localhost:5433/alugatudo_test";
type Log = { ip: string; port: number; action: string; status: number; at: Date };

test("guarda quem acessou, de onde e quando, sem o conteúdo, por 6 meses", async ({ page, playwright, baseURL }) => {
  const db = new pg.Client(url);
  await db.connect();
  try {
    const email = await criarConta(page);
    const { user } = await (await page.request.get("/api/auth/me")).json();
    const { id } = await publicar(page.request);
    for (let i = 0; i < 3; i++) await page.request.get("/api/listings?q=segredo-da-busca");
    const outra = await playwright.request.newContext({ baseURL });
    await outra.post("/api/auth/login", { data: { email, password: "senha-segura" } });
    await page.request.post("/api/auth/logout");

    const logs = async () => (await db.query<Log>("SELECT host(ip) AS ip, port, action, status, at FROM access_logs WHERE user_id = $1 ORDER BY id", [user.id])).rows;
    // A navegação aparece uma vez; cada ação, sempre.
    await expect.poll(async () => (await logs()).map(l => `${l.action} ${l.status}`).sort()).toEqual([
      "POST /api/auth/login 200", "POST /api/auth/logout 200", "POST /api/auth/register 201", "POST /api/listings 201", "acesso 200"]);
    for (const l of await logs()) {
      expect(l.ip).toMatch(/127\.0\.0\.1|::1/);
      expect(l.port).toBeGreaterThan(0);
      expect(Math.abs(Date.now() - l.at.getTime())).toBeLessThan(60_000);
    }
    expect((await db.query("SELECT 1 FROM access_logs WHERE action LIKE '%segredo%'")).rowCount).toBe(0);
    // Ninguém lê os registros pela API.
    expect((await outra.get("/api/access-logs")).status()).toBe(404);

    // Vence em 6 meses; excluir a conta antes disso não apaga.
    await db.query("INSERT INTO access_logs (at, user_id, action, status) VALUES (now() - interval '6 months 1 day', $1, 'vencido', 200), (now() - interval '5 months 29 days', $1, 'no prazo', 200)", [user.id]);
    process.env.DATABASE_URL = url;
    const { deleteOldAccessLogs } = await import("../server/access-log");
    await deleteOldAccessLogs();
    await db.query("DELETE FROM users WHERE id = $1", [user.id]);
    const left = (await logs()).map(l => l.action);
    expect(left).toContain("no prazo");
    expect(left).toContain("POST /api/listings");
    expect(left).not.toContain("vencido");
    expect((await outra.get(`/api/listings/${id}`)).status()).toBe(404);
    await outra.dispose();
  } finally { await db.end(); }
});
