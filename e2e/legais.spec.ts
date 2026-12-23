import { expect, test } from "@playwright/test";

test("páginas legais abrem pelo rodapé e cabem na tela", async ({ page }) => {
  for (const [link, title] of [["Termos de Uso", "Termos de Uso"], ["Privacidade", "Política de Privacidade"], ["Cookies", "Política de Cookies"], ["Segurança", "Segurança"]] as const) {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Institucional" }).getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    for (const width of [320, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${title} em ${width}px`).toBeLessThanOrEqual(width);
    }
  }
});

test("identifica o responsável sem expor o CPF inteiro", async ({ page }) => {
  for (const url of ["/termos", "/privacidade"]) {
    await page.goto(url);
    const main = page.getByRole("main");
    await expect(main).toContainText("Elmo Mota, CPF ***.971.696-**");
    expect(await main.innerText()).not.toMatch(/\d{3}\.\d{3}\.\d{3}-\d{2}|\[CNPJ\]|\[razão social\]/);
  }
});

test("o cadastro leva aos termos e à privacidade", async ({ page }) => {
  await page.goto("/entrar");
  const termos = page.getByRole("main").getByRole("link", { name: "Termos de Uso" });
  await expect(termos).toBeHidden();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(termos).toHaveAttribute("href", "/termos");
  await expect(page.getByRole("main").getByRole("link", { name: "Política de Privacidade" })).toHaveAttribute("href", "/privacidade");
});

test("a política de cookies diz a verdade: visitante não recebe cookie nem fala com terceiros", async ({ page, context, baseURL }) => {
  const fora: string[] = [];
  page.on("request", r => { if (/^http/.test(r.url()) && !r.url().startsWith(baseURL!)) fora.push(r.url()); });
  for (const url of ["/", "/buscar", "/anuncio/21", "/entrar", "/cookies"]) await page.goto(url, { waitUntil: "networkidle" });
  expect(await context.cookies()).toEqual([]);
  expect(fora).toEqual([]);
});
