import { expect, test, type Browser } from "@playwright/test";
import pg from "pg";
import { criarConta, publicar } from "./apoio";

const url = process.env.E2E_DATABASE_URL ?? "postgres://alugatudo:alugatudo@localhost:5433/alugatudo_test";
async function sql(text: string, params: unknown[]) {
  const db = new pg.Client(url);
  await db.connect();
  try { return (await db.query(text, params)).rows; } finally { await db.end(); }
}
async function pessoa(browser: Browser, nome: string, admin = false) {
  const page = await (await browser.newContext()).newPage();
  const email = await criarConta(page, nome);
  if (admin) await sql("UPDATE users SET is_admin = true WHERE email = $1", [email]);
  return { page, email };
}

test("denúncia de anúncio: a moderação remove, o dono vê o motivo e não consegue reativar", async ({ browser, page }) => {
  const dono = (await pessoa(browser, "Dono Suspeito")).page, mod = (await pessoa(browser, "Moderadora", true)).page;
  const { id, title } = await publicar(dono.request);
  await page.goto(`/anuncio/${id}`);
  await page.getByRole("button", { name: "Denunciar anúncio" }).click();
  await expect(page).toHaveURL(/entrar\?volta=/);
  await criarConta(page, "Cliente Atento");
  await page.goto(`/anuncio/${id}`);
  await page.getByRole("button", { name: "Denunciar anúncio" }).click();
  await page.getByLabel("Golpe ou pedido suspeito de dinheiro").check();
  await page.getByLabel(/Conte o que aconteceu/).fill("Pediu Pix antes de mostrar o item.");
  await page.getByRole("button", { name: "Enviar denúncia" }).click();
  await expect(page.getByRole("dialog")).toContainText("Denúncia recebida");
  // Repetir não duplica, e ninguém denuncia o próprio anúncio.
  expect((await page.request.post("/api/reports", { data: { listingId: id, reason: "falso", details: "" } })).status()).toBe(201);
  expect(await sql("SELECT 1 FROM reports WHERE listing_id = $1", [id])).toHaveLength(1);
  expect((await dono.request.post("/api/reports", { data: { listingId: id, reason: "falso", details: "" } })).status()).toBe(400);

  await dono.request.put(`/api/listings/${id}`, { data: { ...(await import("./apoio")).anuncio({ title }), description: "Texto trocado para esconder a prova." } });
  await mod.goto("/conta");
  await mod.getByRole("link", { name: /Moderação/ }).filter({ visible: true }).last().click();
  const caso = mod.getByRole("article").filter({ hasText: title });
  await caso.getByText("Texto do anúncio quando foi denunciado").click();
  await expect(caso).toContainText("Furadeira de impacto com maleta");
  await expect(caso).toContainText("Cliente Atento");
  expect(await mod.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await caso.getByRole("button", { name: "Remover anúncio" }).click();
  await mod.getByLabel("Motivo").fill("Pedido de pagamento antecipado não é permitido.");
  await mod.getByRole("dialog").getByRole("button", { name: "Remover anúncio" }).click();
  await expect(caso).toHaveCount(0);

  expect((await page.request.get(`/api/listings/${id}`)).status()).toBe(404);
  expect((await mod.request.get(`/api/listings/${id}`)).status()).toBe(200);
  await dono.goto("/meus-anuncios");
  await expect(dono.getByRole("article")).toContainText("Pedido de pagamento antecipado");
  await expect(dono.getByRole("article")).not.toContainText("Cliente Atento");
  await expect(dono.getByRole("button", { name: "Reativar" })).toHaveCount(0);
  expect((await dono.request.patch(`/api/listings/${id}/status`, { data: { status: "active" } })).status()).toBe(409);

  await mod.getByRole("link", { name: "Resolvidas" }).click();
  await mod.getByRole("article").filter({ hasText: title }).getByRole("button", { name: "Liberar anúncio" }).click();
  await expect(mod.getByRole("article").filter({ hasText: title })).toContainText("(pausado)");
  expect((await dono.request.patch(`/api/listings/${id}/status`, { data: { status: "active" } })).status()).toBe(200);
  expect((await page.request.get(`/api/listings/${id}`)).status()).toBe(200);
});

test("denúncia de conversa: suspender derruba o acesso, pausa os anúncios e pode ser desfeito", async ({ browser, page }) => {
  const golpista = await pessoa(browser, "Golpista Silva"), mod = (await pessoa(browser, "Moderador", true)).page;
  const { id } = await publicar(golpista.page.request);
  await criarConta(page, "Vítima Quase");
  const conversa = (await (await page.request.post("/api/conversations", { data: { listingId: id, body: "Está livre?" } })).json()).id;
  await golpista.page.request.post(`/api/conversations/${conversa}/messages`, { data: { body: "Manda o código que chegou no seu celular" } });
  await page.goto(`/conversas/${conversa}`);
  await page.getByRole("button", { name: "Denunciar", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("últimas 30 mensagens");
  await page.getByLabel("Outro motivo").check();
  await page.getByLabel(/Conte o que aconteceu/).fill("Pediu meu código de verificação.");
  await page.getByRole("button", { name: "Enviar denúncia" }).click();
  await expect(page.getByRole("dialog")).toContainText("Denúncia recebida");

  await mod.goto("/moderacao");
  const caso = mod.getByRole("article").filter({ hasText: "Golpista Silva" });
  await caso.getByText("Mensagens quando foi denunciada").click();
  await expect(caso).toContainText("Golpista Silva: Manda o código");
  await caso.getByRole("button", { name: "Suspender conta" }).click();
  await mod.getByLabel("Motivo").fill("Tentativa de roubo de código de acesso.");
  await mod.getByRole("dialog").getByRole("button", { name: "Suspender conta" }).click();
  await expect(caso).toHaveCount(0);

  expect((await (await golpista.page.request.get("/api/auth/me")).json()).user).toBeNull();
  expect((await page.request.get(`/api/listings/${id}`)).status()).toBe(404);
  const login = () => golpista.page.request.post("/api/auth/login", { data: { email: golpista.email, password: "senha-segura" } });
  const recusa = await login();
  expect(recusa.status()).toBe(403);
  expect(await recusa.text()).toContain("Tentativa de roubo de código");

  // Excluir o anúncio (e as conversas dele) não apaga a denúncia.
  await sql("DELETE FROM listings WHERE id = $1", [id]);
  await mod.getByRole("link", { name: "Resolvidas" }).click();
  await caso.getByRole("button", { name: "Reativar conta" }).click();
  await expect(caso.getByRole("button", { name: "Reativar conta" })).toHaveCount(0);
  expect((await login()).status()).toBe(200);
});

test("só a moderação entra no painel, e ninguém denuncia conversa alheia", async ({ browser, page, playwright, baseURL }) => {
  const a = (await pessoa(browser, "Ana")).page, b = (await pessoa(browser, "Beto")).page;
  const { id } = await publicar(a.request);
  const conversa = (await (await b.request.post("/api/conversations", { data: { listingId: id, body: "oi" } })).json()).id;
  await criarConta(page);
  expect((await page.request.post("/api/reports", { data: { conversationId: conversa, reason: "golpe", details: "" } })).status()).toBe(404);
  expect((await page.request.post("/api/reports", { data: { listingId: id, conversationId: conversa, reason: "golpe", details: "" } })).status()).toBe(400);
  // Não dá para virar moderador pela API.
  await page.request.patch("/api/auth/me", { data: { name: "Esperto", phone: "", is_admin: true, admin: true } });
  const anonimo = await playwright.request.newContext({ baseURL });
  const { user } = await (await a.request.get("/api/auth/me")).json();
  for (const [r, status] of [[page.request, 403], [anonimo, 401]] as const) {
    expect((await r.get("/api/admin/reports")).status()).toBe(status);
    expect((await r.post("/api/admin/reports/1/resolve", { data: { action: "dismiss" } })).status()).toBe(status);
    expect((await r.post(`/api/admin/listings/${id}/restore`)).status()).toBe(status);
    expect((await r.post(`/api/admin/users/${user.id}/restore`)).status()).toBe(status);
  }
  await page.goto("/moderacao");
  await expect(page.getByRole("main")).toContainText("restrita à equipe de moderação");
  await anonimo.dispose();
});
