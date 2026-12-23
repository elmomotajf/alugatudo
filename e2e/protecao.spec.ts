import { expect, test } from "@playwright/test";
import { criarConta, foto } from "./apoio";

test("troca a senha na conta e derruba os outros aparelhos", async ({ page, playwright, baseURL }) => {
  const email = await criarConta(page);
  const outro = await playwright.request.newContext({ baseURL });
  expect((await outro.post("/api/auth/login", { data: { email, password: "senha-segura" } })).status()).toBe(200);

  await page.goto("/conta");
  const trocar = page.getByRole("button", { name: "Trocar senha" });
  await page.getByLabel("Senha atual").fill("senha-errada");
  await page.getByLabel("Nova senha").fill("cafe com bolo quente");
  await trocar.click();
  await expect(page.getByText("Senha atual incorreta")).toBeVisible();
  await page.getByLabel("Senha atual").fill("senha-segura");
  await page.getByLabel("Nova senha").fill("Flamengo2026!");
  await trocar.click();
  await expect(page.getByText("Esta senha é muito comum")).toBeVisible();
  await page.getByLabel("Nova senha").fill("cafe com bolo quente");
  await trocar.click();
  await expect(page.getByText("Senha trocada.")).toBeVisible();

  expect((await (await outro.get("/api/auth/me")).json()).user).toBeNull();
  expect((await (await page.request.get("/api/auth/me")).json()).user.email).toBe(email);
  expect((await outro.post("/api/auth/login", { data: { email, password: "senha-segura" } })).status()).toBe(401);
  expect((await outro.post("/api/auth/login", { data: { email, password: "cafe com bolo quente" } })).status()).toBe(200);

  await page.getByRole("button", { name: "Sair de todos os aparelhos" }).click();
  await expect(page).toHaveURL(/localhost:\d+\/$/);
  expect((await (await outro.get("/api/auth/me")).json()).user).toBeNull();
  await outro.dispose();
});

test("barra a adivinhação de senha contra uma conta", async ({ page, playwright, baseURL }) => {
  const email = await criarConta(page);
  const robo = await playwright.request.newContext({ baseURL });
  const tentar = async (password: string) => (await robo.post("/api/auth/login", { data: { email, password } })).status();
  // Acertar zera a conta.
  for (let i = 0; i < 5; i++) expect(await tentar(`chute-${i}`)).toBe(401);
  expect(await tentar("senha-segura")).toBe(200);
  for (let i = 0; i < 30; i++) expect(await tentar(`chute-${i}`)).toBe(401);
  expect(await tentar("senha-segura")).toBe(429);
  // Quem já estava dentro continua.
  expect((await (await page.request.get("/api/auth/me")).json()).user.email).toBe(email);
  await robo.dispose();
});

test("mantém 4 aparelhos por conta e desconecta o mais antigo", async ({ page, playwright, baseURL }) => {
  const email = await criarConta(page);
  const conectado = async (r: typeof page.request) => Boolean((await (await r.get("/api/auth/me")).json()).user);
  const aparelhos = [page.request];
  for (let i = 0; i < 4; i++) {
    if (i === 3) for (const a of aparelhos) expect(await conectado(a)).toBe(true);
    const novo = await playwright.request.newContext({ baseURL });
    expect((await novo.post("/api/auth/login", { data: { email, password: "senha-segura" } })).status()).toBe(200);
    aparelhos.push(novo);
  }
  expect(await Promise.all(aparelhos.map(conectado))).toEqual([false, true, true, true, true]);
  for (const a of aparelhos.slice(1)) await a.dispose();
});

test("recusa pedido de outro site e arquivo disfarçado de foto", async ({ page }) => {
  await criarConta(page);
  for (const headers of <Record<string, string>[]>[{ Origin: "https://golpe.exemplo" }, { "Sec-Fetch-Site": "cross-site" }])
    expect((await page.request.post("/api/auth/logout", { headers })).status()).toBe(403);
  const enviar = async (data: Buffer) => (await page.request.post("/api/uploads", { headers: { "Content-Type": "image/jpeg" }, data })).status();
  expect(await enviar(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'))).toBe(415);
  expect(await enviar(await foto("#1d4ed8"))).toBe(201);
});

test("as páginas não violam a política de conteúdo", async ({ page }) => {
  const erros: string[] = [];
  page.on("console", m => { if (/Content Security Policy|Permissions-Policy/i.test(m.text())) erros.push(m.text()); });
  await criarConta(page);
  for (const url of ["/", "/buscar", "/anunciar", "/conta", "/mensagens", "/privacidade"]) {
    const res = await page.goto(url);
    expect(res!.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
    await page.waitForLoadState("networkidle");
  }
  expect(erros).toEqual([]);
});
