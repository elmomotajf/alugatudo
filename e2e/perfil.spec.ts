import { expect, test, type Browser } from "@playwright/test";
import { CATEGORIES } from "../shared/categories";
import pg from "pg";
import sharp from "sharp";
import { anuncio, criarConta, foto, publicar, recebidos } from "./apoio";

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
  const id = (await (await page.request.get("/api/auth/me")).json()).user.id as string;
  return { page, email, id };
}
const arquivo = async (cor = "#1d4ed8") => ({ name: "foto.jpg", mimeType: "image/jpeg", buffer: await foto(cor, true) });
const semSobra = (p: import("@playwright/test").Page) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test("perfil público com foto, texto e anúncios, sem dados privados", async ({ browser, page }) => {
  const dono = await pessoa(browser, "Marina Perfil");
  const { id, title } = await publicar(dono.page.request);
  await dono.page.goto("/conta");
  await dono.page.getByLabel("Escolher foto do perfil").setInputFiles(await arquivo());
  await expect(dono.page.getByText("Trocar foto")).toBeVisible();
  await dono.page.getByLabel(/Sobre você/).fill("Alugo ferramentas desde 2019.");
  await dono.page.getByRole("button", { name: "Salvar dados" }).click();
  await expect(dono.page.getByText("Dados salvos")).toBeVisible();

  await page.goto(`/anuncio/${id}`);
  await page.getByRole("link", { name: /Marina Perfil/ }).click();
  await expect(page).toHaveURL(`/perfil/${dono.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Marina Perfil");
  await expect(page.getByText("Alugo ferramentas desde 2019.")).toBeVisible();
  await expect(page.getByText("Ainda sem avaliações")).toBeVisible();
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  expect(await semSobra(page)).toBeLessThanOrEqual(0);

  const corpo = await (await page.request.get(`/api/users/${dono.id}`)).text();
  expect(corpo).not.toContain(dono.email);
  expect(corpo).not.toMatch(/document|phone"/);
  const img = await page.request.get(JSON.parse(corpo).profile.photo);
  const meta = await sharp(await img.body()).metadata();
  expect([meta.width, meta.height, meta.exif]).toEqual([320, 320, undefined]);

  await dono.page.getByRole("button", { name: "Remover" }).click();
  await expect(dono.page.getByText("Colocar foto")).toBeVisible();
  expect((await page.request.get(`/api/users/${dono.id}/photo`)).status()).toBe(404);
  for (const ruim of ["abc", "00000000-0000-4000-8000-000000000000"]) expect((await page.request.get(`/api/users/${ruim}`)).status()).toBe(404);
});

test("identidade: só a moderação vê as fotos, e a decisão as apaga", async ({ browser, page }) => {
  const mod = await pessoa(browser, "Moderadora", true), nome = `Cliente ${Date.now()}`;
  const email = await criarConta(page, nome);
  const eu = (await (await page.request.get("/api/auth/me")).json()).user.id as string;
  const enviar = async () => {
    await page.goto("/conta");
    await page.getByRole("button", { name: "Quero confirmar" }).click();
    await expect(page.getByRole("button", { name: "Enviar para análise" })).toBeDisabled();
    await page.getByLabel("Foto do documento").setInputFiles(await arquivo());
    await expect(page.getByText("Foto recebida")).toHaveCount(1);
    await page.getByLabel("Foto sua com o documento").setInputFiles(await arquivo("#b91c1c"));
    await expect(page.getByText("Foto recebida")).toHaveCount(2);
    await page.getByLabel(/Autorizo a equipe/).check();
    await page.getByRole("button", { name: "Enviar para análise" }).click();
    await expect(page.getByText("Recebemos suas fotos")).toBeVisible();
  };
  const caso = mod.page.getByRole("article", { name: `Identidade de ${nome}` });
  await enviar();
  expect((await page.request.post("/api/profile/identity", { data: { consent: false } })).status()).toBe(400);
  // Nem o próprio dono, nem visitante, abre as fotos pelo endereço da moderação.
  expect((await page.request.get(`/api/admin/identities/${eu}/document`)).status()).toBe(403);
  expect((await page.request.get("/api/admin/identities")).status()).toBe(403);

  await mod.page.goto("/moderacao?situacao=identidades");
  await expect(caso).toContainText(/CPF \d{3}\.\d{3}\.\d{3}-\d{2}/);
  await expect.poll(() => caso.getByRole("img").first().evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(100);
  expect((await mod.page.request.get(`/api/admin/identities/${eu}/selfie`)).headers()["cache-control"]).toBe("no-store");
  await caso.getByRole("button", { name: "Não confirmar" }).click();
  await caso.getByLabel("O que a pessoa precisa corrigir").fill("A foto do documento saiu cortada.");
  await caso.getByRole("button", { name: "Recusar" }).click();
  await expect(caso).toHaveCount(0);
  await page.goto("/conta");
  await expect(page.getByRole("alert")).toContainText("saiu cortada");

  await enviar();
  await mod.page.reload();
  await caso.getByRole("button", { name: "Confirmar identidade" }).click();
  await expect(caso).toHaveCount(0);
  expect(await sql("SELECT status, document, selfie FROM identity_checks WHERE user_id = $1", [eu])).toEqual([{ status: "approved", document: null, selfie: null }]);
  expect((await mod.page.request.get(`/api/admin/identities/${eu}/document`)).status()).toBe(404);
  await expect.poll(async () => (await recebidos(page.request, email)).map(m => m.subject)).toContain("Identidade confirmada no AlugaTudo");
  await page.goto(`/perfil/${eu}`);
  await expect(page.getByText("Identidade confirmada")).toBeVisible();

  // O nome conferido não muda, nem direto no servidor.
  await page.request.patch("/api/auth/me", { data: { name: "Outro Nome", phone: "", bio: "" } });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Outro Nome");
  await expect(page.getByText("Identidade confirmada")).toBeVisible();
  await page.goto("/conta");
  await expect(page.getByText("Estes dados não mudam por aqui")).toBeVisible();
  await expect(page.getByLabel("Nome", { exact: true })).toHaveCount(0);

  // Ninguém aprova a si mesmo.
  for (const parte of ["document", "selfie"]) expect((await mod.page.request.put(`/api/profile/identity/${parte}`, { data: await foto("#1d4ed8"), headers: { "Content-Type": "image/jpeg" } })).status()).toBe(200);
  expect((await mod.page.request.post("/api/profile/identity", { data: { consent: true } })).status()).toBe(200);
  expect((await mod.page.request.post(`/api/admin/identities/${mod.id}`, { data: { action: "approve" } })).status()).toBe(403);
  expect((await mod.page.request.delete("/api/profile/identity")).status()).toBe(200);
  expect(await sql("SELECT 1 FROM identity_checks WHERE user_id = $1", [mod.id])).toEqual([]);
});

test("os dois confirmam o negócio, se avaliam, e a moderação remove avaliação abusiva", async ({ browser, page }) => {
  const dono = await pessoa(browser, "Dono Avaliado"), mod = await pessoa(browser, "Moderador", true);
  const { id, title } = await publicar(dono.page.request);
  await criarConta(page, "Cliente Avaliador");
  const cliente = (await (await page.request.get("/api/auth/me")).json()).user.id as string;
  await page.goto(`/anuncio/${id}`);
  const conversa = await page.request.post("/api/conversations", { data: { listingId: id, body: "Quero alugar no sábado." } });
  expect(conversa.ok()).toBe(true);
  const [{ id: cid }] = await sql("SELECT id FROM conversations WHERE listing_id = $1", [id]);
  const avaliar = (p: typeof page, rating = 5) => p.request.post(`/api/conversations/${cid}/review`, { data: { rating, comment: "" } });

  await page.goto(`/conversas/${cid}`);
  const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10), br = (d: string) => d.split("-").reverse().join("/");
  const periodo = { from: dia(2), to: dia(5) };
  await page.getByRole("button", { name: "Fechamos negócio" }).click();
  await page.getByLabel("Retirada").fill(periodo.from);
  await page.getByLabel("Devolução").fill(periodo.to);
  await page.getByRole("button", { name: "Enviar para confirmar" }).click();
  await expect(page.getByText("Esperando Dono Avaliado confirmar")).toBeVisible();
  // Um lado só não abre a avaliação, nem repetindo; quem está fora da conversa não mexe em nada.
  expect((await page.request.post(`/api/conversations/${cid}/deal`, { data: periodo })).ok()).toBe(true);
  expect((await avaliar(page)).status()).toBe(409);
  expect((await avaliar(mod.page)).status()).toBe(404);
  expect((await mod.page.request.post(`/api/conversations/${cid}/deal`, { data: periodo })).status()).toBe(404);
  // O outro lado só confirma as datas que viu, e datas trocadas não valem.
  expect((await dono.page.request.post(`/api/conversations/${cid}/deal`, { data: { ...periodo, to: dia(2) } })).status()).toBe(409);
  expect((await page.request.post(`/api/conversations/${cid}/deal`, { data: { from: dia(5), to: dia(2) } })).status()).toBe(400);

  await dono.page.goto(`/conversas/${cid}`);
  await expect(dono.page.getByText(`fecharam negócio, de ${br(periodo.from)} a ${br(periodo.to)}`)).toBeVisible();
  await dono.page.getByRole("button", { name: "Sim, confirmar" }).click();
  await expect(dono.page.getByText("Negócio confirmado pelos dois")).toBeVisible();
  expect(await semSobra(dono.page)).toBeLessThanOrEqual(0);

  // A avaliação só abre no dia seguinte à devolução, e fica aberta por 14 dias.
  await page.reload();
  await expect(page.getByText(`A avaliação abre em ${br(dia(6))}`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Avaliar" })).toHaveCount(0);
  expect((await avaliar(page)).status()).toBe(409);
  // Durante o aluguel, o anúncio não pode ser excluído, só pausado.
  expect((await dono.page.request.delete(`/api/listings/${id}`)).status()).toBe(409);
  await dono.page.goto("/meus-anuncios");
  await expect(dono.page.getByText(`Alugado até ${br(periodo.to)}`)).toBeVisible();
  await expect(dono.page.getByRole("button", { name: "Excluir" })).toHaveCount(0);
  expect((await dono.page.request.patch(`/api/listings/${id}/status`, { data: { status: "paused" } })).ok()).toBe(true);
  const terminou = (dias: number) => sql("UPDATE conversations SET rent_from = (now() AT TIME ZONE 'America/Sao_Paulo')::date - 40, rent_to = (now() AT TIME ZONE 'America/Sao_Paulo')::date - $2::int WHERE id = $1", [cid, dias]);
  await terminou(0);
  expect((await avaliar(page)).status()).toBe(409);
  await terminou(15);
  expect((await avaliar(page)).status()).toBe(409);
  await page.reload();
  await expect(page.getByText("O prazo para avaliar terminou.")).toBeVisible();
  await terminou(14);
  // Com a avaliação em aberto, excluir o anúncio não livra de uma nota ruim.
  expect((await dono.page.request.delete(`/api/listings/${id}`)).status()).toBe(409);
  await page.goto("/");
  await page.getByRole("button", { name: "Notificações: 1 nova" }).click();
  await page.getByRole("link", { name: /O aluguel terminou. Avalie Dono Avaliado/ }).click();
  await page.getByRole("button", { name: "Avaliar" }).click();
  await page.locator("label", { hasText: "4 de 5, Bom" }).click();
  await page.getByLabel(/Conte como foi/).fill("Item em ótimo estado.");
  await page.getByRole("button", { name: "Enviar avaliação" }).click();
  await expect(page.getByText("Você já avaliou.")).toBeVisible();
  expect((await avaliar(page)).status()).toBe(409);
  expect((await avaliar(dono.page, 9)).status()).toBe(400);
  expect((await avaliar(dono.page, 1)).status()).toBe(201);

  // O cliente já avaliou: o anúncio pode ser excluído, e isso não apaga a nota.
  expect((await dono.page.request.delete(`/api/listings/${id}`)).ok()).toBe(true);
  await page.goto(`/perfil/${dono.id}`);
  await expect(page.getByRole("banner").or(page.locator("main")).getByText("4,0")).toBeVisible();
  await expect(page.getByText("Item em ótimo estado.")).toBeVisible();
  await expect(page.getByText(`Como anunciante, em ${title}`)).toBeVisible();

  await page.goto(`/perfil/${cliente}`);
  await page.getByRole("button", { name: "Denunciar avaliação" }).click();
  await page.getByLabel("Golpe ou pedido suspeito de dinheiro").check();
  await page.getByLabel(/Conte o que aconteceu/).fill(`Nota injusta ${cid}`);
  await page.getByRole("button", { name: "Enviar denúncia" }).click();
  await expect(page.getByRole("dialog")).toContainText("Denúncia recebida");
  await mod.page.goto("/moderacao");
  const caso = mod.page.getByRole("article").filter({ hasText: `Nota injusta ${cid}` });
  await caso.getByRole("button", { name: "Remover avaliação" }).click();
  await expect(caso).toHaveCount(0);
  expect((await (await page.request.get(`/api/users/${cliente}`)).json()).profile.reviews).toBe(0);
});

test("denúncia de perfil chega à moderação", async ({ browser, page }) => {
  const alvo = await pessoa(browser, `Perfil Falso ${Date.now()}`), mod = await pessoa(browser, "Moderador", true);
  await criarConta(page);
  expect((await alvo.page.request.post("/api/reports", { data: { userId: alvo.id, reason: "falso", details: "" } })).status()).toBe(400);
  expect((await page.request.post("/api/reports", { data: { userId: alvo.id, reason: "falso", details: "" } })).status()).toBe(201);
  const nome = (await (await page.request.get(`/api/users/${alvo.id}`)).json()).profile.name as string;
  await mod.page.goto("/moderacao");
  const caso = mod.page.getByRole("article").filter({ hasText: nome });
  await caso.getByRole("button", { name: "Suspender conta" }).click();
  await mod.page.getByLabel("Motivo").fill("Perfil se passa por outra pessoa.");
  await mod.page.getByRole("dialog").getByRole("button", { name: "Suspender conta" }).click();
  await expect(caso).toHaveCount(0);
  expect((await page.request.get(`/api/users/${alvo.id}`)).status()).toBe(404);
});

test("faixa de categorias passa sozinha, pausa e leva à busca", async ({ page }) => {
  await page.goto("/");
  const faixa = page.getByRole("navigation", { name: "Categorias" });
  await faixa.scrollIntoViewIfNeeded();
  // A foto de toda categoria existe.
  for (const c of CATEGORIES) expect((await page.request.get(`/categorias/${c.id}.webp`)).headers()["content-type"], c.id).toBe("image/webp");
  await page.mouse.move(0, 0);
  const x = () => faixa.getByRole("link").first().evaluate(e => e.getBoundingClientRect().x);
  const antes = await x();
  await expect.poll(x).toBeLessThan(antes - 5);
  await faixa.getByRole("button", { name: /Pausar/ }).click();
  await page.mouse.move(0, 0);
  const parada = await x();
  await page.waitForTimeout(400);
  expect(await x()).toBe(parada);
  expect(await semSobra(page)).toBeLessThanOrEqual(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(faixa.getByRole("button")).toBeHidden();
  await faixa.getByRole("link", { name: "Veículos" }).click();
  await expect(page).toHaveURL(/categoria=veiculos/);
});

test("telefone e chave Pix são bloqueados nos textos públicos", async ({ page }) => {
  await criarConta(page);
  await page.goto("/conta");
  const bio = page.getByLabel("Sobre você");
  await bio.fill("Me chama no 32 9.8888-7777");
  await expect(page.getByText("Tire o telefone deste texto")).toBeVisible();
  await page.getByRole("button", { name: "Salvar dados" }).click();
  await expect(bio).toBeFocused();
  await expect(page.getByText("Dados salvos")).toHaveCount(0);
  await bio.fill("Chave pix: maria");
  await expect(page.getByText("Tire a chave Pix deste texto")).toBeVisible();
  // Direto no servidor também não passa.
  expect((await page.request.patch("/api/auth/me", { data: { phone: "", bio: "nove oito oito oito oito sete sete sete sete" } })).status()).toBe(400);
  expect((await page.request.post("/api/listings", { data: anuncio({ description: "Alugo por dia, me chame no (32) 98888-7777 a qualquer hora." }) })).status()).toBe(400);
  await bio.fill("Alugo ferramentas desde 2015. Aceito Pix e cartão.");
  await page.getByRole("button", { name: "Salvar dados" }).click();
  await expect(page.getByText("Dados salvos")).toBeVisible();
});
