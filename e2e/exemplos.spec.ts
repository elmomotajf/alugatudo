import { expect, test } from "@playwright/test";

test("os exemplos ficam só na página de como funciona, com foto e aviso", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Ver como o app funciona" }).click();
  await expect(page).toHaveURL("/como-funciona");
  const cards = page.getByRole("region", { name: "Exemplos de anúncios" }).getByRole("listitem").getByRole("button");
  const n = await cards.count();
  expect(n).toBeGreaterThanOrEqual(6);
  for (let i = 0; i < n; i++) {
    await cards.nth(i).scrollIntoViewIfNeeded();
    await expect(cards.nth(i)).toContainText("Exemplo");
    await expect.poll(() => cards.nth(i).locator("img").evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(300);
  }
  for (const width of [320, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
  }
  const titulo = (await cards.first().locator("span.font-medium").innerText()).trim();
  await cards.first().click();
  await expect(page.getByRole("dialog")).toContainText("Este item não está para alugar");
  await page.keyboard.press("Escape");
  const achados = await (await page.request.get(`/api/listings?q=${encodeURIComponent(titulo)}`)).json();
  expect(achados.items.map((l: { title: string }) => l.title)).not.toContain(titulo);
});
