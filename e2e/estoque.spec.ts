import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { criarConta, publicar } from "./apoio";

const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
async function pessoa(browser: Browser, nome: string) {
  const page = await (await browser.newContext()).newPage();
  await criarConta(page, nome);
  return page;
}
const conversar = async (p: Page, listingId: number) => (await (await p.request.post("/api/conversations", { data: { listingId, body: "Tenho interesse." } })).json()).id as number;
const fechar = async (p: Page, conversa: number, from: string, to: string, units: number) => (await p.request.post(`/api/conversations/${conversa}/deal`, { data: { from, to, units } })).status();
const anuncioDe = async (p: Page, id: number) => (await (await p.request.get(`/api/listings/${id}`)).json()).listing;

test("alugar 5 de 10 deixa o anúncio no ar com 5", async ({ browser, page }) => {
  const dono = await pessoa(browser, "Dona Festas");
  const { id, title } = await publicar(dono.request, { quantity: 10 });
  await criarConta(page, "Cliente Festeiro");
  const conversa = await conversar(page, id);

  await page.goto(`/conversas/${conversa}`);
  await page.getByRole("button", { name: "Fechamos negócio" }).click();
  // A retirada já vem com o dia de hoje e não aceita dia passado; o campo não passa do total publicado.
  await expect(page.getByLabel("Retirada")).toHaveValue(await page.getByLabel("Retirada").getAttribute("min") ?? "");
  expect(await fechar(page, conversa, dia(-3), dia(3), 1)).toBe(400);
  expect(await fechar(page, conversa, dia(0), dia(3), 11)).toBe(409);
  await page.getByLabel("Retirada").fill(dia(0));
  await page.getByLabel("Devolução").fill(dia(3));
  await page.getByLabel("Unidades").fill("11");
  await expect(page.getByLabel("Unidades")).toHaveValue("10");
  await page.getByLabel("Unidades").fill("5");
  await page.getByRole("button", { name: "Enviar para confirmar" }).click();
  await expect(page.getByText("Esperando Dona Festas confirmar o negócio: 5 unidades")).toBeVisible();
  // Proposta ainda não confirmada não tira nada do estoque.
  expect((await anuncioDe(page, id)).available).toBe(10);

  // O dono só confirma a quantidade que viu.
  expect(await fechar(dono, conversa, dia(0), dia(3), 4)).toBe(409);
  await dono.goto(`/conversas/${conversa}`);
  await expect(dono.getByText("fecharam negócio: 5 unidades")).toBeVisible();
  await dono.getByRole("button", { name: "Sim, confirmar" }).click();
  await expect(dono.getByText("Negócio confirmado pelos dois: 5 unidades")).toBeVisible();

  // Continua na busca, agora com 5.
  await page.goto(`/buscar?q=${encodeURIComponent(title)}`);
  await expect(page.getByRole("article")).toContainText("5 de 10 disponíveis");
  await page.goto(`/anuncio/${id}`);
  await expect(page.getByRole("complementary")).toContainText("5 de 10 disponíveis");

  // Outro cliente leva as 5 que sobram, mas não 6; em outras datas, as 10 estão livres.
  const outro = await pessoa(browser, "Outro Cliente"), c2 = await conversar(outro, id);
  expect(await fechar(outro, c2, dia(1), dia(2), 6)).toBe(409);
  expect(await fechar(outro, c2, dia(3), dia(6), 10)).toBe(200);
  await outro.request.delete(`/api/conversations/${c2}/deal`);
  expect(await fechar(outro, c2, dia(1), dia(2), 5)).toBe(200);
  expect(await fechar(dono, c2, dia(1), dia(2), 5)).toBe(200);
  expect((await anuncioDe(page, id)).available).toBe(0);
  await page.goto(`/buscar?q=${encodeURIComponent(title)}`);
  await expect(page.getByRole("article")).toContainText("Tudo alugado. Primeira devolução em");
  await dono.goto("/meus-anuncios");
  await expect(dono.getByText("Tudo alugado. Primeira devolução em")).toBeVisible();
});

test("na página do anúncio dá para escolher a quantidade, até o que o anunciante tem", async ({ browser, page }) => {
  const dono = await pessoa(browser, "Dona Cadeiras");
  const { id } = await publicar(dono.request, { quantity: 10, priceDay: 2000, priceWeek: null });
  const { id: unico } = await publicar(dono.request);
  await criarConta(page, "Cliente Quantidade");
  await page.goto(`/anuncio/${unico}`);
  await expect(page.getByLabel("Retirada")).toBeVisible();
  await expect(page.getByLabel("Quantidade")).toHaveCount(0);

  await page.goto(`/anuncio/${id}`);
  await expect(page.getByText("No máximo 10.")).toBeVisible();
  await expect(page.getByText("/dia por unidade")).toBeVisible();
  await page.getByLabel("Retirada").fill(dia(1));
  await page.getByLabel("Devolução").fill(dia(3));
  await page.getByLabel("Quantidade").fill("5");
  await expect(page.getByTestId("estimativa")).toContainText("2 diárias, 5 unidades");
  await expect(page.getByTestId("estimativa")).toContainText(/R\$\s200/);
  await expect(page.getByLabel("Mensagem")).toHaveValue(/alugar 5 unidades de/);
  await page.getByLabel("Quantidade").fill("11");
  await expect(page.getByLabel("Quantidade")).toHaveValue("10");
  await page.getByLabel("Quantidade").fill("5");
  await page.getByRole("button", { name: "Enviar mensagem" }).click();
  await expect(page.getByRole("log")).toContainText("alugar 5 unidades de");
});

test("dois clientes não levam a mesma unidade, mesmo confirmando juntos", async ({ browser }) => {
  const [dono, a, b] = await Promise.all(["Dono Unico", "Cliente Um", "Cliente Dois"].map(n => pessoa(browser, n))) as [Page, Page, Page];
  const { id } = await publicar(dono.request);
  const [ca, cb] = [await conversar(a, id), await conversar(b, id)];
  expect([await fechar(a, ca, dia(1), dia(4), 1), await fechar(b, cb, dia(2), dia(3), 1)]).toEqual([200, 200]);
  const r = await Promise.all([fechar(dono, ca, dia(1), dia(4), 1), fechar(dono, cb, dia(2), dia(3), 1)]);
  expect(r.sort()).toEqual([200, 409]);
  expect((await anuncioDe(a, id)).available).toBe(0);
});

test("anúncios semelhantes: mesma categoria, os mais parecidos primeiro, com o coração", async ({ browser, page }) => {
  const dono = await pessoa(browser, "Dono Varias");
  const marca = randomUUID().slice(0, 8);
  const { id } = await publicar(dono.request, { title: `Base ${marca}` });
  const { title: perto } = await publicar(dono.request, { title: `Perto ${marca}` });
  const pausado = await publicar(dono.request, { title: `Pausado ${marca}` });
  await dono.request.patch(`/api/listings/${pausado.id}/status`, { data: { status: "paused" } });

  const { items } = await (await page.request.get(`/api/listings/${id}/similar`)).json() as { items: { id: number; title: string; category: string; subcategory: string }[] };
  expect(items.length).toBeLessThanOrEqual(8);
  expect(items[0]).toMatchObject({ subcategory: "eletricas" });
  expect(items.every(i => i.category === "ferramentas" && i.id !== id && i.id !== pausado.id)).toBe(true);

  await criarConta(page);
  await page.goto(`/anuncio/${id}`);
  const secao = page.getByRole("region", { name: "Anúncios semelhantes" });
  const cartao = secao.getByRole("article").filter({ hasText: perto });
  await cartao.getByRole("button", { name: `Favoritar ${perto}` }).click();
  await expect(cartao.getByRole("button", { name: `Favoritar ${perto}` })).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await cartao.getByRole("link", { name: perto }).click();
  await expect(page.getByRole("heading", { level: 1, name: perto })).toBeVisible();
});

test("o sino avisa quem precisa confirmar e quem teve a resposta", async ({ browser, page }) => {
  const dono = await pessoa(browser, "Dona Sino");
  const { id, title } = await publicar(dono.request, { quantity: 10 });
  await criarConta(page, "Cliente Sino");
  const conversa = await conversar(page, id);
  const avisos = async (p: Page) => (await (await p.request.get("/api/auth/me")).json()).user.notices as { kind: string; units: number }[];
  await dono.goto("/");
  await dono.getByRole("button", { name: "Notificações", exact: true }).click();
  await expect(dono.getByText("Nenhuma notificação por aqui.")).toBeVisible();

  expect(await fechar(page, conversa, dia(1), dia(2), 3)).toBe(200);
  expect(await avisos(page)).toEqual([]);
  await dono.goto("/");
  await dono.getByRole("button", { name: "Notificações: 1 nova" }).click();
  await expect(dono.getByRole("dialog")).toContainText(`${title}, 3 unidades`);
  expect(await dono.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // Recusou: quem pediu fica sabendo, e o aviso some ao abrir a conversa.
  await dono.request.delete(`/api/conversations/${conversa}/deal`);
  expect(await avisos(dono)).toEqual([]);
  expect((await avisos(page)).map(n => n.kind)).toEqual(["declined"]);
  await page.request.get(`/api/conversations/${conversa}`);
  expect(await avisos(page)).toEqual([]);

  // Cancelar o próprio pedido não avisa ninguém.
  await fechar(page, conversa, dia(1), dia(2), 3);
  await page.request.delete(`/api/conversations/${conversa}/deal`);
  expect([await avisos(page), await avisos(dono)]).toEqual([[], []]);

  await fechar(page, conversa, dia(1), dia(2), 3);
  await dono.goto("/");
  await dono.getByRole("button", { name: "Notificações: 1 nova" }).click();
  await dono.getByRole("link", { name: /Cliente Sino pediu para você confirmar o aluguel/ }).click();
  await dono.getByRole("button", { name: "Sim, confirmar" }).click();
  await expect(dono.getByRole("button", { name: "Notificações", exact: true })).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: "Notificações: 1 nova" }).click();
  await page.getByRole("link", { name: /Dona Sino confirmou o aluguel/ }).click();
  await expect(page.getByText("Negócio confirmado pelos dois: 3 unidades")).toBeVisible();
  await expect(page.getByRole("button", { name: "Notificações", exact: true })).toBeVisible();
});
