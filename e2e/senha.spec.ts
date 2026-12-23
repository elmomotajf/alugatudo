import { expect, test, type APIRequestContext } from "@playwright/test";
import { criarConta } from "./apoio";

type Mail = { from: string; to: string[]; subject: string; text: string };
const correio = `http://localhost:${Number(process.env.E2E_PORT ?? 4100) + 100}`;
const recebidos = async (r: APIRequestContext, email: string) => ((await (await r.get(correio)).json()) as Mail[]).filter(m => m.to.includes(email));

test("recupera a senha pelo link do e-mail, que funciona uma vez e derruba as sessões", async ({ page, browser }) => {
  const email = await criarConta(page);
  const outro = await browser.newContext();
  const p = await outro.newPage();
  await p.goto("/entrar");
  await p.getByRole("link", { name: "Esqueci minha senha" }).click();
  await p.getByLabel("E-mail").fill(email.toUpperCase());
  await p.getByRole("button", { name: "Enviar link" }).click();
  await expect(p.getByRole("status")).toContainText("chega em alguns minutos");
  await expect.poll(async () => (await recebidos(p.request, email)).length).toBe(1);
  const link = /http\S+\/nova-senha#\S+/.exec((await recebidos(p.request, email))[0]!.text)![0];

  await p.goto(link);
  await p.getByLabel("Nova senha").fill("curta");
  await p.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(p.getByText("Use pelo menos 10 caracteres")).toBeVisible();
  await p.getByLabel("Nova senha").fill("outra-senha-boa");
  await p.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(p.getByRole("status")).toContainText("Senha trocada");
  await expect.poll(async () => (await recebidos(p.request, email)).map(m => m.subject)).toContain("Sua senha do AlugaTudo foi trocada");
  expect((await (await page.request.get("/api/auth/me")).json()).user).toBeNull();

  const entrar = (password: string) => p.request.post("/api/auth/login", { data: { email, password } });
  expect((await entrar("senha-segura")).status()).toBe(401);
  expect((await entrar("outra-senha-boa")).status()).toBe(200);

  await p.goto("/");
  await p.goto(link);
  await p.getByLabel("Nova senha").fill("mais-uma-senha");
  await p.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(p.getByRole("alert")).toContainText("já foi usado ou venceu");
  await expect(p.getByRole("link", { name: "Pedir outro link" })).toBeVisible();
  await outro.close();
});

test("não revela quem tem conta nem deixa encher a caixa de entrada", async ({ page }) => {
  const email = await criarConta(page), fantasma = `ninguem-${email}`;
  const pedir = async (e: string) => { const r = await page.request.post("/api/auth/forgot", { data: { email: e } }); return [r.status(), await r.text()]; };
  expect(await pedir(email)).toEqual(await pedir(fantasma));
  for (let i = 0; i < 5; i++) { await pedir(email); await page.waitForTimeout(100); }
  await expect.poll(async () => (await recebidos(page.request, email)).length).toBe(3);
  await page.waitForTimeout(300);
  expect(await recebidos(page.request, email)).toHaveLength(3);
  expect(await recebidos(page.request, fantasma)).toHaveLength(0);
});
