import { expect, test } from "@playwright/test";

const JUIZ_DE_FORA = { latitude: -21.764, longitude: -43.35 };

test("com permissão, a página inicial já abre no estado da pessoa, sem enviar a posição", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, geolocation: JUIZ_DE_FORA, permissions: ["geolocation"] });
  const page = await context.newPage();
  const pedidos: string[] = [];
  page.on("request", r => pedidos.push(r.url() + (r.postData() ?? "")));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Recentes em Minas Gerais" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Minas Gerais por região" })).toBeVisible();
  expect(pedidos.filter(p => /21\.7|43\.3/.test(p))).toEqual([]);

  // Quem volta para o Brasil todo não é levado de novo para o estado.
  await page.getByRole("button", { name: "Trocar de estado" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Recentes em todo o Brasil" })).toBeVisible();
  await page.getByRole("main").getByRole("button", { name: "Todo o Brasil" }).click();
  await page.getByRole("button", { name: "Usar minha localização" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Recentes em Minas Gerais" })).toBeVisible();
  await context.close();
});

test("sem permissão, segue no Brasil todo e o botão explica o que fazer", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Recentes em todo o Brasil" })).toBeVisible();
  await page.getByRole("main").getByRole("button", { name: "Todo o Brasil" }).click();
  await page.getByRole("button", { name: "Usar minha localização" }).click();
  await expect(page.getByRole("alert")).toContainText("A localização está bloqueada");
  await page.getByRole("dialog").getByRole("button", { name: "Bahia" }).click();
  await expect(page.getByRole("button", { name: "Todo o estado: Bahia" })).toBeVisible();
});

test("não troca o lugar que a pessoa já tinha escolhido", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, geolocation: JUIZ_DE_FORA, permissions: ["geolocation"] });
  await context.addInitScript(() => localStorage.setItem("lugar", '{"uf":"ba"}'));
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Recentes em Bahia" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole("heading", { name: "Recentes em Bahia" })).toBeVisible();
  await context.close();
});
