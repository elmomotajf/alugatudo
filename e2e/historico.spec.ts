import { expect, test } from "@playwright/test";
import pg from "pg";
import { anuncio, criarConta, foto, publicar } from "./apoio";

const url = process.env.E2E_DATABASE_URL ?? "postgres://alugatudo:alugatudo@localhost:5433/alugatudo_test";
async function sql(text: string, params: unknown[]) {
  const db = new pg.Client(url);
  await db.connect();
  try { return (await db.query(text, params)).rows; } finally { await db.end(); }
}

test("toda alteração do anúncio fica registrada e avisa quem está conversando", async ({ browser, page }) => {
  const dono = await (await browser.newContext()).newPage(), cliente = await (await browser.newContext()).newPage();
  await criarConta(dono, "Dona Esperta");
  const { id, title } = await publicar(dono.request);
  await criarConta(cliente, "Cliente Atento");
  const conversa = (await (await cliente.request.post("/api/conversations", { data: { listingId: id, body: "Está livre?" } })).json()).id;
  const base = anuncio({ title });
  // Salvar sem mudar nada não cria registro.
  await dono.request.put(`/api/listings/${id}`, { data: base });
  await page.goto(`/anuncio/${id}`);
  await expect(page.getByRole("button", { name: "Ver o que mudou" })).toHaveCount(0);

  await dono.request.put(`/api/listings/${id}`, { data: { ...base, priceDay: 9900, description: "Agora sem maleta e sem brocas, retirar no local.", phone: "69988880000" } });
  await page.reload();
  await page.getByRole("button", { name: "Ver o que mudou" }).click();
  const publico = page.getByRole("dialog");
  await expect(publico).toContainText(/Preço por dia.*R\$ 35.*R\$ 99/s);
  await expect(publico).toContainText("Texto alterado");
  await expect(publico).not.toContainText("com maleta e brocas");
  await expect(publico).not.toContainText("Telefone");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  await cliente.goto(`/conversas/${conversa}`);
  await expect(cliente.getByText("alterou este anúncio depois que vocês começaram a conversar: Descrição, Preço por dia.")).toBeVisible();
  await cliente.getByRole("button", { name: "Ver o que mudou" }).click();
  await expect(cliente.getByRole("dialog")).toContainText("com maleta e brocas");
  await dono.goto(`/conversas/${conversa}`);
  await expect(dono.getByRole("log")).toBeVisible();
  await expect(dono.getByText("alterou este anúncio")).toHaveCount(0);

  // Pausar, reativar e excluir também ficam, e só a moderação vê o que sobrou de um anúncio excluído.
  for (const status of ["paused", "paused", "active"]) await dono.request.patch(`/api/listings/${id}/status`, { data: { status } });
  await dono.request.delete(`/api/listings/${id}`);
  const [{ user_id: donoId }] = await sql("SELECT user_id FROM listing_events WHERE listing_id = $1 LIMIT 1", [id]);
  expect((await cliente.request.get(`/api/listings/${id}/history`)).status()).toBe(404);
  expect((await cliente.request.get(`/api/admin/users/${donoId}/listing-history`)).status()).toBe(403);
  const email = await criarConta(page, "Moderadora");
  await sql("UPDATE users SET is_admin = true WHERE email = $1", [email]);
  const { events } = await (await page.request.get(`/api/admin/users/${donoId}/listing-history`)).json();
  expect(events.map((e: { action: string }) => e.action)).toEqual(["deleted", "resumed", "paused", "edited", "created"]);
  expect(JSON.stringify(events[0].changes)).toContain("sem maleta");
  expect(JSON.stringify(events[3].changes)).toContain("69999990000");
});

test("a foto do perfil abre maior ao tocar", async ({ page }) => {
  await criarConta(page);
  expect((await page.request.put("/api/profile/photo", { data: await foto("#1d4ed8"), headers: { "Content-Type": "image/jpeg" } })).ok()).toBe(true);
  const eu = (await (await page.request.get("/api/auth/me")).json()).user.id;
  await page.goto(`/perfil/${eu}`);
  await page.getByRole("button", { name: /Ampliar foto/ }).click();
  await expect(page.getByRole("dialog").getByRole("img")).toBeVisible();
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
