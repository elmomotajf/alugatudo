import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { anuncio, confirmar, cpf, criarConta, linkDeConfirmacao, publicar, recebidos } from "./apoio";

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
  const email = `vale-${Date.now()}-${celular}@exemplo.com`;
  await page.getByLabel("E-mail").fill(email);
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

  await confirmar(page.request, email);
  const { id, title } = await publicar(page.request);
  await page.goto(`/anuncio/${id}`);
  await expect(page.getByText("Vale Andaimes")).toBeVisible();
  await expect(page.getByText(/Empresa, na AlugaTudo desde/)).toBeVisible();
  const total = async (tipo: string) => (await (await page.request.get(`/api/listings?q=${encodeURIComponent(title)}&anunciante=${tipo}`)).json()).total;
  expect([await total("pj"), await total("pf")]).toEqual([1, 0]);
});

test("CPF é único, fica mascarado e nunca sai na API pública", async ({ page, playwright, baseURL }) => {
  const document = cpf();
  const conta = { accountType: "pf", name: "Bia", document, email: `${randomUUID()}@exemplo.com`, password: "senha-segura", terms: true };
  expect((await page.request.post("/api/auth/register", { data: conta })).status()).toBe(201);
  const me = await (await page.request.get("/api/auth/me")).text();
  expect(me).toContain(`***.***.${document.slice(6, 9)}-**`);
  expect(me).not.toContain(document);

  await confirmar(page.request, conta.email);
  const { id } = await publicar(page.request);
  const outra = await playwright.request.newContext({ baseURL });
  const publico = await (await outra.get(`/api/listings/${id}`)).text();
  expect(publico).toContain('"accountType":"pf"');
  expect(publico).not.toContain(document.slice(6, 9) + "-**");

  const repetida = await outra.post("/api/auth/register", { data: { ...conta, email: `${randomUUID()}@exemplo.com` } });
  expect(repetida.status()).toBe(409);
  expect((await repetida.json()).error.fields).toEqual({ document: "CPF já cadastrado" });
  for (const invalida of [{ ...conta, document: "12345678900" }, { ...conta, accountType: "pj" }, { ...conta, accountType: "x" }, { ...conta, terms: false }])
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

test("só anuncia e conversa depois de confirmar o e-mail, que dá para corrigir", async ({ page, browser }) => {
  const dono = await browser.newContext(), d = await dono.newPage();
  await criarConta(d);
  const { id } = await publicar(d.request);
  await dono.close();

  const errado = `${randomUUID()}@exemplo.com`, certo = `${randomUUID()}@exemplo.com`;
  await page.goto("/entrar?volta=/anunciar");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByLabel("Nome").fill("cliente NOVO da silva");
  await page.getByLabel("CPF").fill(cpf());
  await page.getByLabel("E-mail").fill(errado);
  await page.getByLabel("Senha").fill("senha-segura");
  await expect(page.getByLabel("Nome")).toHaveValue("Cliente NOVO da Silva");
  await page.getByLabel("Nome").fill("cliente novo da silva");
  // O aceite vem marcado; sem ele a conta não é criada.
  const aceite = page.getByRole("checkbox", { name: /Li e concordo com os Termos de Uso e a Política de Privacidade.*não uso conta de terceiros/ });
  await expect(aceite).toBeChecked();
  await aceite.uncheck();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByLabel("Nome")).toBeVisible();
  await aceite.check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("heading", { name: "Confirme seu e-mail" })).toBeVisible();
  const barrado = async () => [
    (await page.request.post("/api/listings", { data: anuncio() })).status(),
    (await page.request.post("/api/conversations", { data: { listingId: id, body: "Oi" } })).status(),
    (await page.request.get(`/api/listings/${id}/phone`)).status(),
    (await page.request.post("/api/uploads", { data: Buffer.from("x"), headers: { "Content-Type": "image/jpeg" } })).status()];
  expect(await barrado()).toEqual([403, 403, 403, 403]);
  expect((await (await page.request.get("/api/auth/me")).json()).user.name).toBe("Cliente Novo da Silva");
  const antigo = await linkDeConfirmacao(page.request, errado);

  await page.getByRole("button", { name: "Corrigir e-mail" }).click();
  await page.getByLabel("E-mail correto").fill(certo);
  await page.getByRole("button", { name: "Salvar e enviar" }).click();
  await expect(page.getByRole("status")).toContainText("Link enviado");
  await page.goto("/");
  await expect(page.getByText("Confirme seu e-mail para anunciar")).toBeVisible();

  // O link do e-mail errado não vale mais.
  await page.goto(antigo);
  await expect(page.getByRole("alert")).toContainText("venceu ou não vale mais");
  const link = await linkDeConfirmacao(page.request, certo);
  await page.goto("/");
  await page.goto(link);
  await expect(page.getByRole("status")).toContainText("E-mail confirmado");
  await page.getByRole("main").getByRole("link", { name: "Anunciar grátis" }).click();
  await expect(page.getByRole("button", { name: /^Ferramentas e obra/ })).toBeVisible();
  await expect(page.getByText("Confirme seu e-mail")).toHaveCount(0);
  await publicar(page.request);
  // Confirmado, o e-mail não muda mais por aqui nem gera novos envios.
  await page.request.post("/api/auth/confirm/send", { data: { email: errado } });
  expect((await (await page.request.get("/api/auth/me")).json()).user.email).toBe(certo);
  expect(await recebidos(page.request, certo)).toHaveLength(1);
});

test("página aberta desde antes de uma publicação pede para recarregar", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByLabel("Nome", { exact: true }).fill("Bia");
  await page.getByLabel("CPF").fill("11111111111");
  await page.getByLabel("E-mail").fill("bia@exemplo.com");
  await page.getByLabel("Senha").fill("correio azul 42");
  const criar = page.getByRole("button", { name: "Criar conta" });
  await criar.click();
  await expect(page.getByText("CPF inválido")).toBeVisible();
  await page.route(url => url.pathname === "/", r => r.fulfill({ contentType: "text/html", body: '<script src="/assets/index-nova.js"></script>' }));
  await criar.click();
  await expect(page.getByRole("alert")).toContainText("Recarregue a página");
  await expect(page.getByRole("button", { name: "Recarregar" })).toBeVisible();
});

test("não dá para pedir vários e-mails de confirmação seguidos", async ({ page }) => {
  const email = `${randomUUID()}@exemplo.com`;
  const conta = await page.request.post("/api/auth/register", { data: { accountType: "pf", name: "Rafa", document: cpf(), email, password: "senha-segura", terms: true } });
  expect((await conta.json()).user.emailWait).toBeGreaterThan(50);
  // Direto no servidor, sem passar pelo botão, e ao mesmo tempo.
  const pedidos = await Promise.all([1, 2, 3].map(() => page.request.post("/api/auth/confirm/send", { data: { email } })));
  expect(pedidos.map(r => r.status())).toEqual([429, 429, 429]);

  await page.clock.install();
  await page.goto("/conta");
  const reenviar = page.getByRole("button", { name: /^Enviar de novo/ });
  await expect(reenviar).toHaveText(/em \d+ s$/);
  await expect(reenviar).toBeDisabled();
  await linkDeConfirmacao(page.request, email);
  expect(await recebidos(page.request, email)).toHaveLength(1);
  // Trocado o endereço, o pedido sai na hora, mesmo com vários toques, e a contagem recomeça.
  const certo = `${randomUUID()}@exemplo.com`;
  const trocas = await Promise.all([1, 2, 3].map(() => page.request.post("/api/auth/confirm/send", { data: { email: certo } })));
  expect(trocas.map(r => r.status()).sort()).toEqual([200, 429, 429]);
  expect(await recebidos(page.request, certo)).toHaveLength(1);
});

test("trocar de página depois de uma publicação já carrega a versão nova", async ({ page }) => {
  await page.clock.install();
  await page.goto("/entrar");
  await page.evaluate(() => { document.title = "x"; (window as unknown as { antiga: boolean }).antiga = true; });
  const antiga = () => page.evaluate(() => (window as unknown as { antiga?: boolean }).antiga === true).catch(() => true);
  // Sem publicação nova, trocar de página não recarrega.
  await page.clock.fastForward(120_000);
  await page.getByRole("link", { name: "Esqueci minha senha" }).click();
  await expect(page.getByRole("heading", { name: "Recuperar senha" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(await antiga()).toBe(true);
  await page.route(url => url.pathname === "/", r => r.fulfill({ contentType: "text/html", body: '<script src="/assets/index-nova.js"></script>' }));
  await page.clock.fastForward(120_000);
  await page.getByRole("link", { name: "Voltar para entrar" }).click();
  await expect.poll(antiga).toBe(false);
  await expect(page).toHaveURL(/\/entrar$/);
});
