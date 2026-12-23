import type { Request, Response } from "express";
import sharp from "sharp";
import { CATEGORIES, categoryById, subcategoryById } from "../shared/categories";
import { brl, listingPath, mainPrice } from "../shared/listing";
import { regionById, STATES } from "../shared/regions";
import { config } from "./config";
import { one, rows } from "./db";
import { HttpError } from "./http";
import { getImage } from "./storage";

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const absolute = (path: string) => config.appOrigin + path;
const cut = (s: string, max: number) => { const t = s.replace(/\s+/g, " ").trim(); return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t; };

type Page = { title: string; description?: string; path?: string; image?: string; noindex?: boolean; status?: number; data?: object };

const PAGES: Record<string, [title: string, description: string]> = {
  "/como-funciona": ["Ver como o app funciona", "Veja o passo a passo para alugar e para anunciar de graça no AlugaTudo, com exemplos de anúncios."],
  "/seguranca": ["Segurança", "Dicas para alugar com segurança: como evitar golpes, o que conferir na entrega e como denunciar."],
  "/termos": ["Termos de Uso", "As regras para anunciar e alugar no AlugaTudo."],
  "/privacidade": ["Política de Privacidade", "Quais dados o AlugaTudo guarda, para quê e como pedir a exclusão."],
  "/cookies": ["Política de Cookies", "Os cookies que o AlugaTudo usa e para que servem."],
};
/** Páginas públicas, mas que não interessam a buscadores. */
const TITLES: Record<string, string> = { "/entrar": "Entrar ou criar conta", "/anunciar": "Anunciar grátis", "/recuperar-senha": "Recuperar senha" };
const text = (v: unknown) => (typeof v === "string" ? v : undefined);

async function listingPage(id: number): Promise<Page> {
  const l = await one<{ id: number; title: string; description: string; category: string; city: string; uf: string; key: string | null; priceHour: number | null; priceDay: number | null; priceWeek: number | null; priceMonth: number | null }>(
    `SELECT l.id, l.title, l.description, l.category, c.name AS city, r.uf, l.price_hour AS "priceHour", l.price_day AS "priceDay", l.price_week AS "priceWeek", l.price_month AS "priceMonth",
       (SELECT key FROM images i WHERE i.listing_id = l.id ORDER BY position LIMIT 1) AS key
     FROM listings l JOIN cities c ON c.id = l.city_id JOIN regions r ON r.id = c.region_id WHERE l.id = $1 AND l.status = 'active'`, [id]);
  if (!l) return { title: "Anúncio indisponível", noindex: true, status: 404 };
  const price = mainPrice(l)!, place = `${l.city}, ${l.uf.toUpperCase()}`, path = listingPath(l);
  // A chave muda quando a foto muda: assim o WhatsApp não mostra a foto antiga.
  const image = l.key ? absolute(`/compartilhar/${l.id}.jpg?v=${l.key.replace(/\W/g, "").slice(-12)}`) : undefined;
  return {
    title: l.title, path, image,
    description: `Aluguel por ${brl(price.cents)}/${price.label} em ${place}. ${cut(l.description, 110)}`,
    data: {
      "@type": "Product", name: l.title, description: cut(l.description, 500), category: categoryById(l.category)?.name, image, url: absolute(path),
      offers: {
        "@type": "Offer", url: absolute(path), availability: "https://schema.org/InStock", priceCurrency: "BRL", price: (price.cents / 100).toFixed(2), areaServed: place,
        businessFunction: "http://purl.org/goodrelations/v1#LeaseOut",
        priceSpecification: { "@type": "UnitPriceSpecification", price: (price.cents / 100).toFixed(2), priceCurrency: "BRL", unitText: price.label },
      },
    },
  };
}

async function searchPage(query: Record<string, unknown>): Promise<Page> {
  const category = categoryById(text(query.categoria)), sub = subcategoryById(category?.id, text(query.sub));
  const cityId = Number(text(query.cidade));
  const city = Number.isInteger(cityId) && cityId > 0 && cityId < 1e8
    ? await one<{ id: number; name: string; uf: string }>("SELECT c.id, c.name, r.uf FROM cities c JOIN regions r ON r.id = c.region_id WHERE c.id = $1", [cityId]) : undefined;
  const region = city ? undefined : regionById(text(query.regiao) ?? "");
  const state = STATES.find(s => s.uf === text(query.uf)?.toLowerCase());
  const place = city ? `${city.name}, ${city.uf.toUpperCase()}` : region?.name ?? state?.name ?? "todo o Brasil";
  const what = sub?.name ?? category?.name;
  // Só categoria e lugar formam uma página própria no Google; os demais filtros apontam para ela.
  const params = new URLSearchParams();
  if (category) params.set("categoria", category.id);
  if (sub) params.set("sub", sub.id);
  const uf = city?.uf ?? region?.uf ?? state?.uf;
  if (uf) params.set("uf", uf);
  if (region) params.set("regiao", region.id);
  if (city) params.set("cidade", String(city.id));
  return {
    title: `${what ? `${what} para alugar` : "Aluguel de tudo"} em ${place}`,
    description: `Encontre ${what ? `${what.toLowerCase()} para alugar` : "carros, máquinas, ferramentas e itens de festa para alugar"} em ${place}. Compare preços e fale direto com o dono.`,
    path: `/buscar${params.size ? `?${params}` : ""}`,
    // Busca digitada geraria páginas infinitas no Google.
    noindex: Boolean(text(query.q)?.trim()),
  };
}

async function describe(url: URL): Promise<Page> {
  const path = url.pathname.replace(/(.)\/$/, "$1");
  if (path === "/") return { title: "Alugue qualquer coisa perto de você", path };
  if (path === "/buscar") return searchPage(Object.fromEntries(url.searchParams));
  const id = Number(/^\/anuncio\/(?:[^/]*-)?(\d{1,9})$/.exec(path)?.[1]);
  if (id) return listingPage(id);
  const page = Object.hasOwn(PAGES, path) ? PAGES[path] : undefined;
  if (page) return { title: page[0], description: page[1], path };
  // Conta, conversas e perfis: não vão para o Google.
  return { title: (Object.hasOwn(TITLES, path) && TITLES[path]) || "Alugue qualquer coisa perto de você", noindex: true };
}

/** Título, descrição e imagem no HTML: WhatsApp e buscadores não executam o JavaScript da página. */
export async function sendPage(html: string, req: Request, res: Response) {
  const url = URL.parse(req.originalUrl.replace(/^\/+/, "/"), config.appOrigin) ?? new URL(config.appOrigin);
  const p = await describe(url);
  const title = escapeHtml(`${p.title} | AlugaTudo`);
  const tags = [
    `<title>${title}</title>`,
    p.description && `<meta name="description" content="${escapeHtml(p.description)}">`,
    p.noindex && `<meta name="robots" content="noindex">`,
    p.path && !p.noindex && `<link rel="canonical" href="${escapeHtml(absolute(p.path))}">`,
    `<meta property="og:title" content="${escapeHtml(p.title)}">`,
    p.description && `<meta property="og:description" content="${escapeHtml(p.description)}">`,
    p.path && `<meta property="og:url" content="${escapeHtml(absolute(p.path))}">`,
    `<meta property="og:image" content="${escapeHtml(p.image ?? absolute("/compartilhar.jpg?v=2"))}">`,
    // "<" escapado: um "</script>" na descrição do anúncio fecharia o bloco.
    p.data && `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...p.data }).replace(/</g, "\\u003c")}</script>`,
  ].filter(Boolean) as string[];
  // Tira do HTML padrão o que esta página redefine.
  const replaced = [/<title>.*?<\/title>\s*/s, /<link rel="canonical"[^>]*>\s*/, /<meta property="og:title"[^>]*>\s*/, /<meta property="og:url"[^>]*>\s*/, /<meta property="og:image"[^>]*>\s*/,
    ...(p.description ? [/<meta name="description"[^>]*>\s*/, /<meta property="og:description"[^>]*>\s*/] : [])];
  const base = replaced.reduce((h, r) => h.replace(r, ""), html);
  // Função no replace: um "$&" no título do anúncio seria interpretado como padrão.
  res.status(p.status ?? 200).set("Cache-Control", "no-cache").type("html").send(base.replace("</head>", () => `  ${tags.join("\n    ")}\n  </head>`));
}

/** Foto do anúncio no formato dos cartões de link (1200 x 630). Inteira, sobre ela mesma desfocada: nada fica cortado. */
export async function shareImage(req: Request, res: Response) {
  const id = Number(/^\d{1,9}$/.exec(String(req.params.id))?.[0]);
  const image = id ? await one<{ key: string }>(
    "SELECT i.key FROM images i JOIN listings l ON l.id = i.listing_id WHERE l.id = $1 AND l.status = 'active' ORDER BY i.position LIMIT 1", [id]) : undefined;
  if (!image) throw new HttpError(404, "Não encontrado.");
  const photo = await getImage(image.key);
  const [background, front] = await Promise.all([
    sharp(photo).resize(1200, 630, { fit: "cover" }).blur(30).modulate({ brightness: 0.6 }).toBuffer(),
    sharp(photo).resize(1200, 630, { fit: "inside" }).toBuffer()]);
  const jpeg = await sharp(background).composite([{ input: front }]).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
  res.set("Cache-Control", "public, max-age=3600, s-maxage=3600").type("jpeg").send(jpeg);
}

export function robots(_req: Request, res: Response) {
  res.type("text").send(["User-agent: *", "Allow: /", "Disallow: /api/", "Disallow: /conta", "Disallow: /conversas", "Disallow: /favoritos", "Disallow: /meus-anuncios", "Disallow: /moderacao", "",
    `Sitemap: ${absolute("/sitemap.xml")}`, ""].join("\n"));
}

export async function sitemap(_req: Request, res: Response) {
  const listings = await rows<{ id: number; title: string; day: string }>(
    "SELECT id, title, to_char(updated_at, 'YYYY-MM-DD') AS day FROM listings WHERE status = 'active' ORDER BY created_at DESC, id DESC LIMIT 40000");
  // Lugares só entram quando têm anúncio: página vazia atrapalha no Google.
  const places = await rows<{ category: string; uf: string; city: number }>(
    `SELECT DISTINCT l.category, r.uf, c.id AS city FROM listings l JOIN cities c ON c.id = l.city_id JOIN regions r ON r.id = c.region_id WHERE l.status = 'active' LIMIT 5000`);
  const paths: [string, string?][] = [["/"], ...Object.keys(PAGES).map(p => [p] as [string]), ["/buscar"],
    ...CATEGORIES.map(c => [`/buscar?categoria=${c.id}`] as [string]),
    ...[...new Set(places.map(p => p.uf))].map(uf => [`/buscar?uf=${uf}`] as [string]),
    ...places.map(p => [`/buscar?categoria=${p.category}&uf=${p.uf}&cidade=${p.city}`] as [string]),
    ...listings.map(l => [listingPath(l), l.day] as [string, string])];
  res.set("Cache-Control", "public, max-age=3600, s-maxage=3600").type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(([p, day]) => `<url><loc>${escapeHtml(absolute(p))}</loc>${day ? `<lastmod>${day}</lastmod>` : ""}</url>`).join("\n")}
</urlset>
`);
}
