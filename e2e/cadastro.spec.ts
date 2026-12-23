import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { cpf, criarConta, publicar } from "./apoio";

test("empresa se cadastra com CNPJ e aparece como empresa", async ({ page }) => {
  const celular = test.info().project.name === "celular";
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByText("Empresa", { exact: true }).click();
  await expect(page.getByLabel("CPF")).toBeHidden();
  await page.getByLabel("CNPJ").fill("12ABC34501DE36");
  await expect(page.getByLabel("CNPJ")).toHaveValue("12.ABC.345/01DE-36");
  await page.getByLabel("Razão social").fill("Andaimes do Vale Ltda");
  await page.getByLabel("Nome fantasia").fill("Vale Andaimes");
  await page.getByLabel("E-mail").fill(`vale-${Date.now()}-${celular}@exemplo.com`);
  await page.getByLabel("Senha").fill("senha-segura");
  const criar = page.getByRole("button", { name: "Criar conta" });
  await criar.click();
  await expect(page.getByText("CNPJ inválido")).toBeVisible();
  await page.getByLabel("CNPJ").fill("12.ABC.345/01DE-35");
  await criar.click();
  await expect(page).toHaveURL(/localhost:\d+\/$/);

  await page.goto("/conta");
  await expect(page.getByText("Andaimes do Vale Ltda")).toBeVisible();
  await expect(page.getByText("12.ABC.345/01DE-35")).toBeVisible();

  const { id, title } = await publicar(page.request);
  await page.goto(`/anuncio/${id}`);
  await expect(page.getByText("Vale Andaimes")).toBeVisible();
  await expect(page.getByText(/Empresa, na AlugaTudo desde/)).toBeVisible();
  const total = async (tipo: string) => (await (await page.request.get(`/api/listings?q=${encodeURIComponent(title)}&anunciante=${tipo}`)).json()).total;
  expect([await total("pj"), await total("pf")]).toEqual([1, 0]);
});

test("CPF é único, fica mascarado e nunca sai na API pública", async ({ page, playwright, baseURL }) => {
  const document = cpf();
  const conta = { accountType: "pf", name: "Bia", document, email: `${randomUUID()}@exemplo.com`, password: "senha-segura" };
  expect((await page.request.post("/api/auth/register", { data: conta })).status()).toBe(201);
  const me = await (await page.request.get("/api/auth/me")).text();
  expect(me).toContain(`***.***.${document.slice(6, 9)}-**`);
  expect(me).not.toContain(document);

  const { id } = await publicar(page.request);
  const outra = await playwright.request.newContext({ baseURL });
  const anuncio = await (await outra.get(`/api/listings/${id}`)).text();
  expect(anuncio).toContain('"accountType":"pf"');
  expect(anuncio).not.toContain(document.slice(6, 9) + "-**");

  const repetida = await outra.post("/api/auth/register", { data: { ...conta, email: `${randomUUID()}@exemplo.com` } });
  expect(repetida.status()).toBe(409);
  expect((await repetida.json()).error.fields).toEqual({ document: "CPF já cadastrado" });
  for (const invalida of [{ ...conta, document: "12345678900" }, { ...conta, accountType: "pj" }, { ...conta, accountType: "x" }])
    expect((await outra.post("/api/auth/register", { data: invalida })).status()).toBe(400);
  await outra.dispose();
});

test("trocar o tipo de conta limpa o documento digitado", async ({ page }) => {
  await criarConta(page);
  await page.request.post("/api/auth/logout");
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByLabel("CPF").fill("52998224725");
  await expect(page.getByLabel("CPF")).toHaveValue("529.982.247-25");
  await page.getByText("Empresa", { exact: true }).click();
  await expect(page.getByLabel("CNPJ")).toHaveValue("");
});
