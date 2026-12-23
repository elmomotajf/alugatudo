import { expect, test, type APIRequestContext } from "@playwright/test";
import sharp from "sharp";
import { criarConta, publicar } from "./apoio";

const html = async (r: APIRequestContext, url: string) => { const res = await r.get(url); return { status: res.status(), text: await res.text() }; };
const todos = (text: string, re: RegExp) => [...text.matchAll(re)].map(m => m[1]);

test("cada página tem um só título, descrição e imagem para compartilhar", async ({ request, baseURL }) => {
  for (const [url, titulo] of [["/", "Alugue qualquer coisa perto de você"], ["/como-funciona", "Ver como o app funciona"], ["/termos", "Termos de Uso"],
    ["/buscar?categoria=ferramentas&uf=mg&ordem=menor", "Ferramentas e obra para alugar em Minas Gerais"]] as const) {
    const { text } = await html(request, url);
    expect(todos(text, /<title>(.*?)<\/title>/g), url).toEqual([`${titulo} | AlugaTudo`]);
    expect(todos(text, /name="description" content="([^"]+)"/g), url).toHaveLength(1);
    expect(todos(text, /property="og:title" content="([^"]+)"/g), url).toEqual([titulo]);
    expect(todos(text, /property="og:image" content="([^"]+)"/g), url).toEqual([`${baseURL}/compartilhar.jpg?v=2`]);
    expect(todos(text, /rel="canonical" href="([^"]+)"/g), url).toHaveLength(1);
    expect(text, url).not.toContain("noindex");
  }
  // O filtro de ordem não cria outra página para o Google.
  expect((await html(request, "/buscar?categoria=ferramentas&uf=mg&ordem=menor")).text).toContain(`href="${baseURL}/buscar?categoria=ferramentas&#38;uf=mg"`);
  const img = await request.get("/compartilhar.jpg");
  expect(await sharp(await img.body()).metadata()).toMatchObject({ width: 1200, height: 630 });
  expect((await img.body()).length).toBeLessThan(300_000);
});

test("páginas pessoais e buscas digitadas ficam fora do Google", async ({ request }) => {
  for (const url of ["/conta", "/conversas", "/perfil/00000000-0000-4000-8000-000000000000", "/buscar?q=ford", "/confirmar-email", "/nao-existe", "/constructor"])
    expect((await html(request, url)).text, url).toContain('name="robots" content="noindex"');
  expect(await html(request, "/anuncio/x-999999999")).toMatchObject({ status: 404 });
});

test("anúncio entra no mapa do site e leva preço e cidade no link", async ({ page, baseURL }) => {
  await criarConta(page);
  const { id } = await publicar(page.request, { description: "Com brocas </script><b>novas</b> e maleta." });
  const { text } = await html(page.request, `/anuncio/${id}`);
  expect(text).toMatch(/og:description" content="Aluguel por R\$[^"]+\/dia em [^"]+, RO\./);
  const dados = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(text)![1]!);
  expect(dados).toMatchObject({ "@type": "Product", offers: { price: "35.00", priceCurrency: "BRL" } });
  expect(dados.description).toContain("</script>");
  const canonical = /rel="canonical" href="([^"]+)"/.exec(text)![1]!;
  const mapa = await (await page.request.get("/sitemap.xml")).text();
  expect(mapa).toContain(`<loc>${canonical}</loc>`);
  await page.request.delete(`/api/listings/${id}`);
  expect(await (await page.request.get("/sitemap.xml")).text()).not.toContain(canonical);
  expect(await (await page.request.get("/robots.txt")).text()).toContain(`Sitemap: ${baseURL}/sitemap.xml`);
});
