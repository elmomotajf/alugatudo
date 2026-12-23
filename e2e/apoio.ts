import { randomInt, randomUUID } from "node:crypto";
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import sharp from "sharp";
import { isCpf } from "../shared/document";

/** CPF aleatório com dígitos verificadores corretos. */
export function cpf(): string {
  const base = String(randomInt(100_000_000, 999_999_999));
  for (let i = 0; i < 100; i++) if (isCpf(base + String(i).padStart(2, "0"))) return base + String(i).padStart(2, "0");
  return cpf();
}

type Mail = { from: string; to: string[]; subject: string; text: string };
const correio = `http://localhost:${Number(process.env.E2E_PORT ?? 4100) + 100}`;
export const recebidos = async (r: APIRequestContext, email: string) => ((await (await r.get(correio)).json()) as Mail[]).filter(m => m.to.includes(email));
/** Espera o e-mail de confirmação chegar e devolve o link. */
export async function linkDeConfirmacao(r: APIRequestContext, email: string) {
  const buscar = async () => (await recebidos(r, email)).filter(m => m.subject.startsWith("Confirme")).map(m => /http\S+\/confirmar-email#\S+/.exec(m.text)![0]).at(-1);
  await expect.poll(buscar).toBeTruthy();
  return (await buscar())!;
}
export async function confirmar(r: APIRequestContext, email: string) {
  const token = (await linkDeConfirmacao(r, email)).split("#")[1];
  expect((await r.post("/api/auth/confirm", { data: { token } })).status()).toBe(200);
}

export async function criarConta(page: Page, name = "Pessoa Teste") {
  const email = `${randomUUID()}@exemplo.com`;
  // page.request divide os cookies com a página: ela já abre logada.
  expect((await page.request.post("/api/auth/register", { data: { accountType: "pf", name, document: cpf(), email, password: "senha-segura", terms: true } })).status()).toBe(201);
  await confirmar(page.request, email);
  return email;
}

export const anuncio = (extra: object = {}) => ({
  category: "ferramentas", subcategory: "eletricas", title: `Furadeira ${randomUUID().slice(0, 8)}`, description: "Furadeira de impacto com maleta e brocas.",
  attrs: { marca: "Makita", voltagem: "220 V" }, quantity: 1, priceHour: null, priceDay: 3500, priceWeek: 14000, priceMonth: null, deposit: null,
  delivery: false, cep: "", cityId: 1100205, zone: null, neighborhood: "Olaria", phone: "69999990000", images: [], ...extra,
});
export async function publicar(request: APIRequestContext, extra: object = {}) {
  const data = anuncio(extra);
  const res = await request.post("/api/listings", { data });
  expect(res.status()).toBe(201);
  return { id: (await res.json()).id as number, title: data.title };
}

/** Passo a passo de anunciar: avança uma etapa. */
export const continuar = (page: Page) => page.getByRole("button", { name: "Continuar" }).click();
export async function enviarFoto(page: Page) {
  await page.getByLabel("Escolher fotos").setInputFiles({ name: "item.jpg", mimeType: "image/jpeg", buffer: await foto("#1d4ed8") });
  await expect(page.getByRole("img", { name: "Foto 1" })).toBeVisible();
}

export const foto = (color: string, exif = false) => {
  const img = sharp({ create: { width: 2400, height: 1600, channels: 3, background: color } }).jpeg();
  return (exif ? img.withExif({ IFD0: { Copyright: "SEGREDO" }, IFD3: { GPSLatitude: "21/1 45/1 0/1" } }) : img).toBuffer();
};
