import { expect, test } from "@playwright/test";
import { anuncio, criarConta, publicar } from "./apoio";

test("estimativa, conversa entre as duas partes, telefone e favorito", async ({ page, browser }) => {
  const dono = await browser.newContext();
  const paginaDono = await dono.newPage();
  await criarConta(paginaDono, "Dona Oficina");
  const { id, title } = await publicar(paginaDono.request);

  await page.goto(`/anuncio/${id}`);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Retirada").fill(dia(3));
  await page.getByLabel("Devolução").fill(dia(12));
  // 9 dias: uma semana (R$ 140) + 2 diárias (R$ 70)
  await expect(page.getByTestId("estimativa")).toContainText("9 diárias");
  await expect(page.getByTestId("estimativa")).toContainText(/R\$\s210/);
  await page.getByRole("button", { name: "Entrar para enviar mensagem" }).click();
  await expect(page).toHaveURL(/entrar\?volta=%2Fanuncio/);

  await criarConta(page, "Rafa Cliente");
  await page.goto(`/anuncio/${id}`);
  await page.getByRole("button", { name: `Favoritar ${title}` }).click();
  await expect(page.getByText("aparece quando os dois confirmarem o aluguel")).toBeVisible();
  expect((await page.request.get(`/api/listings/${id}/phone`)).status()).toBe(403);
  await page.getByLabel("Mensagem").fill("Oi, a furadeira está livre sábado?");
  await page.getByRole("button", { name: "Enviar mensagem" }).click();
  await expect(page).toHaveURL(/\/conversas\/\d+/);
  await expect(page.getByRole("log")).toContainText("livre sábado");

  // Mensagem ou proposta de um lado só não liberam o WhatsApp.
  const telefone = async () => (await page.request.get(`/api/listings/${id}/phone`)).status();
  await expect(page.getByText("aparece quando os dois confirmarem o aluguel")).toBeVisible();
  expect(await telefone()).toBe(403);
  await page.getByRole("button", { name: "Fechamos negócio" }).click();
  await page.getByRole("dialog").getByLabel("Retirada").fill(dia(3));
  await page.getByRole("dialog").getByLabel("Devolução").fill(dia(12));
  await page.getByRole("button", { name: "Enviar para confirmar" }).click();
  await expect(page.getByText("Esperando Dona Oficina confirmar")).toBeVisible();
  expect(await telefone()).toBe(403);
  await paginaDono.goto("/conversas");
  await paginaDono.getByRole("link", { name: /Rafa Cliente/ }).click();
  await paginaDono.getByRole("button", { name: "Sim, confirmar" }).click();

  // Os dois confirmaram: aparece na conversa e no anúncio, e continua valendo se o dono pausar o anúncio.
  await page.getByRole("button", { name: "Ver WhatsApp do anunciante" }).click();
  await expect(page.getByRole("link", { name: "(69) 99999-0000" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Abrir WhatsApp" })).toHaveAttribute("href", /wa\.me\/5569999990000/);
  const conversa = page.url();
  await page.getByRole("link", { name: title }).last().click();
  await expect(page.getByRole("button", { name: "Ver WhatsApp do anunciante" })).toBeVisible();
  await page.goto(conversa);
  const pausar = (status: string) => paginaDono.request.patch(`/api/listings/${id}/status`, { data: { status } });
  await pausar("paused");
  expect(await telefone()).toBe(200);
  await pausar("active");

  await expect(paginaDono.getByRole("button", { name: /WhatsApp/ })).toHaveCount(0);
  await paginaDono.getByRole("textbox", { name: "Mensagem" }).fill("Está sim!");
  await paginaDono.getByRole("textbox", { name: "Mensagem" }).press("Enter");
  await expect(paginaDono.getByRole("log")).toContainText("Está sim!");
  await expect(page.getByRole("log")).toContainText("Está sim!"); // chega sem recarregar

  await page.goto("/favoritos");
  await expect(page.getByRole("article")).toContainText(title);
  await dono.close();
});

test("ninguém mexe no que é de outra pessoa", async ({ page, browser, playwright, baseURL }) => {
  await criarConta(page);
  const { id } = await publicar(page.request);
  const intruso = await browser.newContext();
  const outra = await intruso.newPage();
  await criarConta(outra);
  const r = outra.request;
  expect((await r.put(`/api/listings/${id}`, { data: anuncio() })).status()).toBe(404);
  expect((await r.patch(`/api/listings/${id}/status`, { data: { status: "paused" } })).status()).toBe(404);
  expect((await r.delete(`/api/listings/${id}`)).status()).toBe(404);
  const publico = (await (await r.get(`/api/listings/${id}`)).json()).listing;
  expect(publico).toMatchObject({ phone: null, cep: null, hasPhone: true, mine: false });

  const conversa = (await (await r.post("/api/conversations", { data: { listingId: id, body: "oi" } })).json()).id;
  const terceiro = await browser.newContext();
  const t = await terceiro.newPage();
  await criarConta(t);
  expect((await t.request.get(`/api/conversations/${conversa}`)).status()).toBe(404);
  expect((await t.request.post(`/api/conversations/${conversa}/messages`, { data: { body: "x" } })).status()).toBe(404);

  // A foto de uma pessoa não pode ser levada para o anúncio de outra.
  const { foto } = await import("./apoio");
  const img = (await (await page.request.post("/api/uploads", { data: await foto("#000"), headers: { "Content-Type": "image/jpeg" } })).json()).photo.id;
  expect((await r.post("/api/listings", { data: anuncio({ images: [img] }) })).status()).toBe(400);

  const anonimo = await playwright.request.newContext({ baseURL });
  expect((await anonimo.get(`/api/listings/${id}/phone`)).status()).toBe(401);
  expect((await anonimo.post("/api/listings", { data: anuncio() })).status()).toBe(401);
  expect((await page.request.delete(`/api/listings/${id}`, { headers: { Origin: "https://malicioso.com" } })).status()).toBe(403);
  await Promise.all([intruso.close(), terceiro.close(), anonimo.dispose()]);
});

test("login recusa senha errada e o link do anúncio tem prévia para WhatsApp", async ({ page }) => {
  const email = await criarConta(page);
  const { id } = await publicar(page.request, { title: 'Serra "mármore" <b>$& nova' });
  const html = await (await page.request.get(`/anuncio/x-${id}`)).text();
  expect(html).toContain('property="og:title" content="Serra &#34;mármore&#34; &#60;b&#62;$&#38; nova"');

  await page.goto("/conta");
  await page.getByRole("button", { name: "Sair da conta" }).click();
  await page.goto("/entrar?volta=//malicioso.com");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("errada-errada");
  const entrar = page.getByRole("main").getByRole("button", { name: "Entrar" });
  await entrar.click();
  await expect(page.getByRole("alert")).toContainText("E-mail ou senha incorretos");
  await page.getByLabel("Senha").fill("senha-segura");
  await entrar.click();
  await expect(page).toHaveURL(/localhost:\d+\/$/);
});

test("texto que o banco não aceita vira erro de validação, não falha do servidor", async ({ page }) => {
  await criarConta(page);
  expect((await page.request.get("/api/listings?cidade=3550308&bairro=%00")).status()).toBe(400);
  for (const extra of [{ title: "Furadeira \u0000 nova" }, { attrs: { marca: "a\u0000b" } }, { attrs: { marca: "\ud800" } }])
    expect((await page.request.post("/api/listings", { data: anuncio(extra) })).status(), JSON.stringify(extra)).toBe(400);
});
