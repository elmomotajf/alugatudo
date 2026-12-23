import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { confirmar, anuncio, continuar, cpf, criarConta, enviarFoto, foto, publicar } from "./apoio";

test("foto pesada é reduzida no aparelho antes do envio", async ({ page }) => {
  await criarConta(page);
  await page.goto("/anunciar");
  await page.getByRole("button", { name: /^Ferramentas e obra/ }).click();
  await page.getByLabel("Título").fill("Furadeira de impacto");
  await continuar(page);
  const pesada = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: "#000", noise: { type: "gaussian", mean: 128, sigma: 30 } } }).jpeg({ quality: 88 }).toBuffer();
  expect(pesada.length).toBeGreaterThan(4_500_000);
  const envio = page.waitForRequest("**/api/uploads");
  await page.getByLabel("Escolher fotos").setInputFiles({ name: "pesada.jpg", mimeType: "image/jpeg", buffer: pesada });
  expect(Number((await (await envio).allHeaders())["content-length"])).toBeLessThan(4_000_000);
  await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
  // Cabem 3: o que passa do limite é avisado, não some calado.
  await page.getByLabel("Escolher fotos").setInputFiles(await Promise.all(["#111", "#222", "#333"].map(async (c, i) => ({ name: `${i}.jpg`, mimeType: "image/jpeg", buffer: await foto(c) }))));
  await expect(page.getByRole("img", { name: "Foto 3" })).toBeVisible();
  await expect(page.getByTestId("foto")).toHaveCount(3);
  await expect(page.getByText("no máximo 3 fotos")).toBeVisible();
  const ids = Array.from({ length: 4 }, () => crypto.randomUUID());
  expect((await page.request.post("/api/listings", { data: anuncio({ images: ids }) })).status()).toBe(400);
});

test("anuncia do zero: cadastro, categoria, fotos, publicação e edição", async ({ page }) => {
  await page.goto("/anunciar");
  await expect(page).toHaveURL(/\/entrar\?volta=/);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByLabel("Nome").fill("Marina Locações");
  await page.getByLabel("CPF").fill(cpf());
  const email = `marina-${Date.now()}-${test.info().project.name}@exemplo.com`;
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-segura");
  await page.getByRole("button", { name: "Criar conta" }).click();

  await expect(page).toHaveURL(/\/anunciar$/);
  await confirmar(page.request, email);
  await page.reload();
  await page.getByRole("button", { name: /^Ferramentas e obra/ }).click();

  // Título: vazio não passa, e o foco vai para o campo.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Como vai ser o título do anúncio?");
  await continuar(page);
  await expect(page.getByText("Use pelo menos 5 caracteres")).toBeVisible();
  await expect(page.getByLabel("Título")).toBeFocused();
  await page.getByLabel("Título").fill("Betoneira 150 L 110V quase nova");
  await page.keyboard.press("Enter");

  await continuar(page);
  await expect(page.getByText("Adicione pelo menos uma foto para publicar")).toBeVisible();
  await page.getByLabel("Escolher fotos").setInputFiles([
    { name: "vermelha.jpg", mimeType: "image/jpeg", buffer: await foto("#b91c1c", true) },
    { name: "verde.jpg", mimeType: "image/jpeg", buffer: await foto("#15803d") },
  ]);
  await expect(page.getByTestId("foto").getByRole("img")).toHaveCount(2);
  const verde = await page.getByRole("img", { name: "Foto 2" }).getAttribute("src");
  await page.getByRole("button", { name: "Mover foto 2 para antes" }).click();
  await expect(page.getByRole("img", { name: "Foto 1" })).toHaveAttribute("src", verde!);
  await continuar(page);

  // O título já disse o tipo, o volume e a voltagem.
  await expect(page.getByText("Tipo sugerido pelo título")).toBeVisible();
  await expect(page.getByText("Preenchemos 2 campos pelo título")).toBeVisible();
  await expect(page.getByLabel("Volume (L)")).toHaveValue("150");
  await expect(page.getByLabel("Voltagem")).toHaveValue("110 V");
  await expect(page.getByLabel("Condição")).toHaveValue("");
  await page.getByLabel("Volume (L)").fill("160");
  await expect(page.getByText("Preenchemos 1 campo pelo título")).toBeVisible();
  // Voltar pelo navegador não perde nada, e passar de novo pelo título respeita a correção.
  await page.goBack();
  await expect(page.getByTestId("foto")).toHaveCount(2);
  await page.getByRole("button", { name: "Voltar" }).click();
  await expect(page.getByLabel("Título")).toHaveValue("Betoneira 150 L 110V quase nova");
  await page.getByLabel("Título").fill("Betoneira 150 L quase nova");
  await continuar(page);
  await continuar(page);
  await expect(page.getByLabel("Volume (L)")).toHaveValue("160");
  await expect(page.getByLabel("Voltagem")).toHaveValue("");
  await page.getByLabel("Voltagem").selectOption("220 V");
  await continuar(page);

  await continuar(page);
  await expect(page.getByText("Escolha a cidade")).toBeVisible();
  await expect(page.getByLabel("Descrição")).toBeFocused();
  await page.getByLabel("Descrição").fill("Betoneira pequena, ideal para reforma. Ajudo a carregar.");
  await page.getByRole("button", { name: "Escolher cidade" }).click();
  await page.getByRole("dialog").getByLabel("Buscar lugar").fill("SP");
  await page.getByRole("dialog").getByRole("button", { name: "São Paulo" }).click();
  await page.getByRole("dialog").getByLabel("Buscar cidade").fill("São Paulo");
  await page.getByRole("dialog").getByRole("button", { name: /^São Paulo/ }).last().click();
  await page.getByLabel("Zona").selectOption("Zona Leste");
  await page.getByLabel("Bairro").fill("Mooca");
  await continuar(page);

  await continuar(page);
  await expect(page.getByText("Informe o preço de pelo menos um período")).toBeVisible();
  await page.getByLabel("Por dia").pressSequentially("5550");
  await expect(page.getByLabel("Por dia")).toHaveValue("55,50");
  await page.getByLabel("Por semana").fill("20000");
  await continuar(page);

  await expect(page.getByRole("region", { name: "Resumo" })).toContainText(/55,50\/diaMooca, São Paulo, SP/);
  await page.getByLabel("Telefone ou WhatsApp").fill("11988887777");
  await page.getByRole("button", { name: "Publicar anúncio" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Betoneira 150 L quase nova" })).toBeVisible();
  await expect(page.getByText("Mooca, Zona Leste, São Paulo, SP")).toBeVisible();
  await expect(page.getByRole("img", { name: /foto 1 de 2/ })).toHaveAttribute("src", verde!.replace("-mini", ""));

  await page.getByRole("link", { name: "Editar anúncio" }).click();
  await expect(page.getByLabel("Por dia")).toHaveValue("55,50");
  await page.getByRole("button", { name: "Remover foto 2" }).click();
  await page.getByLabel("Por dia").fill("60,00");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText(/R\$\s60\/dia/)).toBeVisible();
  await expect(page.getByRole("img", { name: /foto 1 de 1/ })).toBeVisible();
});

test("a foto publicada perde o GPS e é reduzida", async ({ page }) => {
  await criarConta(page);
  const original = await foto("#1d4ed8", true);
  expect((await sharp(original).metadata()).exif).toBeDefined();
  const res = await page.request.post("/api/uploads", { data: original, headers: { "Content-Type": "image/jpeg" } });
  expect(res.status()).toBe(201);
  const saved = await sharp(await (await page.request.get((await res.json()).photo.url)).body()).metadata();
  expect(saved).toMatchObject({ format: "webp", width: 1600 });
  expect(saved.exif).toBeUndefined();

  const falso = await page.request.post("/api/uploads", { data: Buffer.from("<script>"), headers: { "Content-Type": "image/png" } });
  expect(falso.status()).toBe(415);
});

test("CEP preenche cidade e bairro", async ({ page }) => {
  await criarConta(page);
  // A resposta é simulada: o teste não pode depender do serviço externo de CEP.
  await page.route("**/api/locations/cep/13010000", r => r.fulfill({ json: { city: { id: 3509502, name: "Campinas", regionId: "sp-19" }, neighborhood: "Centro" } }));
  await page.goto("/anunciar");
  await page.getByRole("button", { name: /^Outros/ }).click();
  await page.getByLabel("Título").fill("Item qualquer");
  await continuar(page);
  await enviarFoto(page);
  await continuar(page);
  await continuar(page);
  await page.getByLabel("CEP").fill("13010-000");
  await expect(page.getByRole("status").filter({ hasText: "Centro, Campinas, SP" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Campinas, SP" })).toBeVisible();
  await expect(page.getByLabel("Bairro")).toHaveValue("Centro");
});

test("pausar tira da busca, reativar devolve e excluir apaga", async ({ page }) => {
  await criarConta(page);
  const { title } = await publicar(page.request);
  const total = async () => (await (await page.request.get(`/api/listings?q=${encodeURIComponent(title)}`)).json()).total;
  await page.goto("/meus-anuncios");
  await page.getByRole("button", { name: "Pausar" }).click();
  await expect(page.getByText("Pausado")).toBeVisible();
  expect(await total()).toBe(0);
  await page.getByRole("button", { name: "Reativar" }).click();
  await expect(page.getByText("No ar")).toBeVisible();
  expect(await total()).toBe(1);
  await page.getByRole("button", { name: "Excluir" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Excluir anúncio" }).click();
  await expect(page.getByText("Você ainda não anunciou nada")).toBeVisible();
  expect(await total()).toBe(0);
});

test("recarregar no meio recomeça pela categoria, e o tipo pode ser escolhido à mão", async ({ page }) => {
  await criarConta(page);
  await page.goto("/anunciar?etapa=preco");
  await expect(page).toHaveURL(/\/anunciar$/);
  await page.getByRole("button", { name: /^Carros e veículos/ }).click();
  await page.getByLabel("Título").fill("Honda azul 2020 impecável");
  await continuar(page);
  // Foto lenta não prende ninguém: o envio segue em segundo plano.
  await page.route("**/api/uploads", async r => { await new Promise(ok => setTimeout(ok, 1500)); await r.continue(); });
  await page.getByLabel("Escolher fotos").setInputFiles({ name: "lenta.jpg", mimeType: "image/jpeg", buffer: await foto("#1d4ed8") });
  await expect(page.getByLabel("Enviando")).toBeVisible();
  await continuar(page);
  // Honda faz carro e moto: o sistema pergunta em vez de chutar.
  await expect(page.getByText("Qual destes é o seu item?")).toBeVisible();
  await continuar(page);
  await expect(page.getByText("Escolha o tipo")).toBeVisible();
  await page.getByRole("button", { name: "Motos" }).click();
  await expect(page.getByLabel("Marca")).toHaveValue("Honda");
  await expect(page.getByLabel("Ano")).toHaveValue("2020");
  await page.getByRole("button", { name: "Voltar" }).click();
  await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
});

test("fila converte a foto para AVIF e mantém o WebP de reserva", async ({ page }) => {
  await criarConta(page);
  const up = await page.request.post("/api/uploads", { data: await foto("#0f766e"), headers: { "Content-Type": "image/jpeg" } });
  const { photo } = await up.json() as { photo: { id: string; url: string } };
  expect(photo.url).toMatch(/\.webp$/);
  const created = await page.request.post("/api/listings", { data: anuncio({ images: [photo.id] }) });
  expect(created.ok()).toBe(true);
  const mine = async () => ((await (await page.request.get("/api/me/listings")).json()) as { items: { id: number; thumb: string }[] }).items[0]!;
  await expect.poll(async () => (await mine()).thumb, { timeout: 20_000 }).toMatch(/-mini\.avif$/);
  const { id, thumb } = await mine();
  const avif = await page.request.get(photo.url.replace(/webp$/, "avif"));
  expect(avif.headers()["content-type"]).toBe("image/avif");
  await page.goto(`/anuncio/${id}`);
  const img = page.getByRole("img", { name: /foto 1 de 1/ });
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => [el.currentSrc.endsWith(".avif"), el.naturalWidth])).toEqual([true, 1600]);
  // A prévia do link é um JPEG no tamanho dos cartões, e apagar o anúncio leva a foto junto.
  const previa = new URL(/og:image" content="([^"]+)"/.exec(await (await page.request.get(`/anuncio/${id}`)).text())![1]!);
  expect(previa.pathname).toBe(`/compartilhar/${id}.jpg`);
  const cartao = await page.request.get(previa.pathname + previa.search);
  expect(await sharp(await cartao.body()).metadata()).toMatchObject({ format: "jpeg", width: 1200, height: 630 });
  expect((await page.request.delete(`/api/listings/${id}`)).ok()).toBe(true);
  expect((await page.request.get(previa.pathname)).status()).toBe(404);
  for (const url of [photo.url, photo.url.replace(/webp$/, "avif"), thumb, thumb.replace(/avif$/, "webp")])
    await expect.poll(async () => (await page.request.get(url)).status()).toBe(404);
});

test("os exemplos do formulário acompanham a categoria e o tipo", async ({ page }) => {
  await criarConta(page);
  for (const [categoria, exemplo] of [["Imóveis e espaços", /Apartamento/], ["Festas e eventos", /mesa/i]] as const) {
    await page.goto("/anunciar");
    await page.getByRole("button", { name: new RegExp(`^${categoria}`) }).click();
    await expect(page.getByLabel("Título")).toHaveAttribute("placeholder", exemplo);
  }
});
