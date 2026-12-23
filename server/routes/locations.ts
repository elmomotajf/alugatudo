import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { normalize, slugify, type City, type Neighborhood } from "../../shared/listing";
import cities from "../data/cities.json";
import { rows } from "../db";
import { HttpError, parse } from "../http";

export const locationsRouter = Router();

locationsRouter.get("/cities", async (req, res) => {
  const { uf } = parse(z.object({ uf: z.string().length(2) }), req.query);
  const cities = await rows<City>(
    `SELECT c.id, c.name, c.region_id AS "regionId" FROM cities c JOIN regions r ON r.id = c.region_id
     WHERE r.uf = $1 ORDER BY c.name`, [uf.toLowerCase()]);
  res.set("Cache-Control", "public, max-age=86400").json({ cities });
});

const index = cities.map(([id, name, regionId]) => ({ city: { id, name, regionId } as City, key: normalize(name as string) }));
/** Campo único de localização: cidades pelo nome e bairros que têm anúncio, sem exigir acento. */
locationsRouter.get("/suggest", async (req, res) => {
  const { q } = parse(z.object({ q: z.string().trim().min(2).max(60) }), req.query);
  const term = normalize(q).replace(/[%_\\]/g, "");
  const rank = (key: string) => (key === term ? 0 : key.startsWith(term) ? 1 : key.includes(` ${term}`) ? 2 : 3);
  const found = index.filter(c => rank(c.key) < 3)
    .sort((a, b) => rank(a.key) - rank(b.key) || a.key.length - b.key.length || a.key.localeCompare(b.key)).slice(0, 8).map(c => c.city);
  const hoods = await rows<{ name: string; count: number; id: number; city: string; regionId: string }>(
    `SELECT min(l.neighborhood) AS name, count(*)::int AS count, c.id, c.name AS city, c.region_id AS "regionId"
     FROM listings l JOIN cities c ON c.id = l.city_id
     WHERE l.status = 'active' AND sem_acento(l.neighborhood) LIKE $1
     GROUP BY c.id, lower(l.neighborhood) ORDER BY count DESC, name LIMIT 8`, [`${term}%`]);
  const neighborhoods: Neighborhood[] = hoods.map(h => ({ name: h.name, count: h.count, city: { id: h.id, name: h.city, regionId: h.regionId } }));
  res.json({ cities: found, neighborhoods });
});

/** Bairros que têm anúncio ativo na cidade, dos mais movimentados aos menos. */
locationsRouter.get("/neighborhoods", async (req, res) => {
  const { cidade } = parse(z.object({ cidade: z.coerce.number().int().positive().max(9_999_999) }), req.query);
  const neighborhoods = await rows<{ name: string; count: number }>(
    `SELECT min(neighborhood) AS name, count(*)::int AS count FROM listings
     WHERE city_id = $1 AND status = 'active' GROUP BY lower(neighborhood) ORDER BY count DESC, name LIMIT 200`, [cidade]);
  res.json({ neighborhoods });
});

locationsRouter.get("/counts", async (_req, res) => {
  const counts = await rows<{ regionId: string; count: number }>(
    `SELECT c.region_id AS "regionId", count(*)::int AS count FROM listings l JOIN cities c ON c.id = l.city_id
     WHERE l.status = 'active' GROUP BY c.region_id`);
  res.json({ counts });
});

const brasilApi = z.object({ state: z.string(), city: z.string(), neighborhood: z.string().nullish() });
const viaCep = z.object({ uf: z.string(), localidade: z.string(), bairro: z.string().nullish(), ibge: z.coerce.number().int() });
async function fetchJson<T extends z.ZodType>(url: string, schema: T): Promise<z.output<T> | null> {
  const r = await fetch(url, { signal: AbortSignal.timeout(4000) }).catch(() => null);
  return r?.ok ? schema.safeParse(await r.json().catch(() => null)).data ?? null : null;
}
async function findCity(uf: string, match: (c: City) => boolean) {
  const cities = await rows<City>(
    `SELECT c.id, c.name, c.region_id AS "regionId" FROM cities c JOIN regions r ON r.id = c.region_id WHERE r.uf = $1`, [uf.toLowerCase()]);
  return cities.find(match);
}

// Os serviços de CEP são gratuitos e bloqueiam quem abusa.
const cepLimiter = rateLimit({
  windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { error: { message: "Muitas consultas seguidas. Escolha a cidade manualmente." } },
});
locationsRouter.get("/cep/:cep", cepLimiter, async (req, res) => {
  const cep = String(req.params.cep).replace(/\D/g, "");
  if (cep.length !== 8) throw new HttpError(400, "CEP incompleto.");
  const a = await fetchJson(`https://brasilapi.com.br/api/cep/v1/${cep}`, brasilApi);
  let city = a && await findCity(a.state, c => slugify(c.name) === slugify(a.city));
  let neighborhood = a?.neighborhood;
  if (!city) {
    // Os Correios e o IBGE divergem em alguns nomes (Santa Isabel/Izabel do Pará); o ViaCEP traz o código do IBGE.
    const b = await fetchJson(`https://viacep.com.br/ws/${cep}/json/`, viaCep);
    city = b && await findCity(b.uf, c => c.id === b.ibge);
    neighborhood = b?.bairro;
  }
  if (!city) throw new HttpError(404, "CEP não encontrado. Escolha a cidade manualmente.");
  res.json({ city, neighborhood: neighborhood ?? "" });
});
