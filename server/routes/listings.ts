import { Router, type Request } from "express";
import { z } from "zod";
import { categoryById, subcategoryById } from "../../shared/categories";
import { brDate, listingInput, searchWords, type ListingCard, type ListingDetail, type SearchResult } from "../../shared/listing";
import { currentUserId, isAdmin, requireUser, requireVerified } from "../auth";
import { one, pool, rows, tx, type Db } from "../db";
import { HttpError, idParam, parse } from "../http";
import { diff, publicHistory, record, snapshot } from "../listing-history";
import { personJson, toPerson, type PersonRow } from "../person";
import { limit, limitByUser } from "../rate-limit";
import { buildSearch } from "../search";
import { HELD_UNTIL, RENTED, STOCK_COLUMNS } from "../stock";
import { deleteImages, photoUrl } from "../storage";

export const listingsRouter = Router();
export const meRouter = Router();

type Input = z.output<typeof listingInput>;
type CardRow = Omit<ListingCard, "thumb"> & { thumbKey: string | null; thumbAvif: boolean | null };

const FROM = "FROM listings l JOIN cities c ON c.id = l.city_id JOIN regions r ON r.id = c.region_id";
/** `viewer` é o placeholder ($n) com o id de quem está vendo, ou NULL. */
const cardColumns = (viewer: string) => `
  l.id, l.title, l.category, l.subcategory, l.quantity, l.delivery, l.status, l.zone, l.neighborhood, ${STOCK_COLUMNS},
  l.price_hour AS "priceHour", l.price_day AS "priceDay", l.price_week AS "priceWeek", l.price_month AS "priceMonth",
  l.condo_fee AS "condoFee", l.iptu, l.removed_reason AS "removedReason",
  l.city_id AS "cityId", c.name AS city, r.uf, r.id AS "regionId", l.created_at AS "createdAt",
  (SELECT i.thumb_key FROM images i WHERE i.listing_id = l.id ORDER BY i.position LIMIT 1) AS "thumbKey",
  (SELECT i.avif FROM images i WHERE i.listing_id = l.id ORDER BY i.position LIMIT 1) AS "thumbAvif",
  (SELECT count(*)::int FROM images i WHERE i.listing_id = l.id) AS "photoCount",
  EXISTS (SELECT 1 FROM favorites f WHERE f.listing_id = l.id AND f.user_id = ${viewer}::uuid) AS favorite`;
const toCard = ({ thumbKey, thumbAvif, ...row }: CardRow): ListingCard => ({ ...row, thumb: thumbKey && photoUrl(thumbKey, thumbAvif === true) });

listingsRouter.get("/", async (req, res) => {
  const viewer = await currentUserId(req);
  const s = buildSearch(req.query);
  const [count, items] = await Promise.all([
    one<{ n: number }>(`SELECT count(*)::int AS n ${FROM} WHERE ${s.where}`, s.params),
    rows<CardRow>(
      `SELECT ${cardColumns(`$${s.params.length + 1}`)} ${FROM} WHERE ${s.where} ORDER BY ${s.order} LIMIT ${s.limit} OFFSET ${s.offset}`,
      [...s.params, viewer]),
  ]);
  const result: SearchResult = { items: items.map(toCard), total: count!.n, page: s.page, pages: Math.ceil(count!.n / s.limit) };
  res.json(result);
});

listingsRouter.get("/:id", async (req, res) => {
  const viewer = await currentUserId(req);
  const row = await one<CardRow & Omit<ListingDetail, keyof ListingCard | "photos" | "owner" | "mine"> & { person: PersonRow }>(
    `SELECT ${cardColumns("$2")}, l.description, l.attrs, l.deposit, l.cep, l.phone, l.phone IS NOT NULL AS "hasPhone",
       (SELECT max(e.created_at) FROM listing_events e WHERE e.listing_id = l.id AND e.action = 'edited' AND EXISTS (SELECT 1 FROM jsonb_array_elements(e.changes) x WHERE x->>'field' NOT IN ('phone', 'cep'))) AS "editedAt",
       EXISTS (SELECT 1 FROM conversations t WHERE t.listing_id = l.id AND t.renter_id = $2 AND t.deal_at IS NOT NULL) AS dealt,
       ${personJson("u")} AS person
     ${FROM} JOIN users u ON u.id = l.user_id WHERE l.id = $1`, [idParam(req), viewer]);
  const mine = Boolean(row && viewer === row.person.id);
  if (!row || (row.status !== "active" && !mine && !(await isAdmin(viewer)))) throw new HttpError(404, "Este anúncio não está mais disponível.");
  const photos = await rows<{ id: string; key: string; thumb_key: string; avif: boolean }>(
    "SELECT id, key, thumb_key, avif FROM images WHERE listing_id = $1 ORDER BY position", [row.id]);
  const { person, cep, phone, ...rest } = row;
  const listing: ListingDetail = {
    ...rest, ...toCard(rest), mine,
    cep: mine ? cep : null, phone: mine ? phone : null,
    owner: toPerson(person),
    photos: photos.map(p => ({ id: p.id, url: photoUrl(p.key, p.avif), thumb: photoUrl(p.thumb_key, p.avif) })),
  };
  res.json({ listing });
});

/** Mesma categoria, do mais parecido ao menos: tipo igual e perto primeiro. */
listingsRouter.get("/:id/similar", async (req, res) => {
  const viewer = await currentUserId(req), id = idParam(req);
  const l = await one<{ category: string; subcategory: string; city: number; region: string; uf: string }>(
    `SELECT l.category, l.subcategory, l.city_id AS city, r.id AS region, r.uf ${FROM} WHERE l.id = $1`, [id]);
  if (!l) throw new HttpError(404, "Este anúncio não está mais disponível.");
  const items = await rows<CardRow>(
    `SELECT ${cardColumns("$1")} ${FROM} WHERE l.status = 'active' AND l.id <> $2 AND l.category = $3
     ORDER BY l.subcategory = $4 DESC, l.city_id = $5 DESC, r.id = $6 DESC, r.uf = $7 DESC, l.created_at DESC, l.id DESC LIMIT 8`,
    [viewer, id, l.category, l.subcategory, l.city, l.region, l.uf]);
  res.json({ items: items.map(toCard) });
});

// Só depois de os dois confirmarem o aluguel na conversa. Continua valendo com o anúncio pausado: é comum pausar o que acabou de alugar.
const phoneLimiter = limit("telefone", 60, 60, "Você já viu muitos telefones nesta hora. Use o chat ou volte mais tarde.");
const phoneUserLimiter = limitByUser("telefone", 60, 60, "Você já viu muitos telefones nesta hora. Use o chat ou volte mais tarde.");
listingsRouter.get("/:id/phone", phoneLimiter, phoneUserLimiter, async (req, res) => {
  const viewer = await requireVerified(req);
  const l = await one<{ phone: string | null; allowed: boolean }>(
    `SELECT phone, user_id = $2 OR EXISTS (SELECT 1 FROM conversations c WHERE c.listing_id = listings.id AND c.renter_id = $2 AND c.deal_at IS NOT NULL) AS allowed
     FROM listings WHERE id = $1 AND (status <> 'removed' OR user_id = $2)`, [idParam(req), viewer]);
  if (l && !l.allowed) throw new HttpError(403, "O WhatsApp aparece quando você e o anunciante confirmarem o aluguel na conversa.");
  if (!l?.phone) throw new HttpError(404, "Este anunciante atende só pelo chat.");
  res.json({ phone: l.phone });
});

async function searchText(input: Input, db: Db) {
  const city = await one<{ name: string }>("SELECT name FROM cities WHERE id = $1", [input.cityId], db);
  if (!city) throw new HttpError(400, "Confira os campos destacados.", { cityId: "Escolha a cidade" });
  return searchWords([input.title, categoryById(input.category)!.name, subcategoryById(input.category, input.subcategory)!.name,
    ...Object.values(input.attrs).flat(), city.name, input.neighborhood, input.description].join(" ")).join(" ");
}

/** Liga as fotos ao anúncio na ordem recebida e devolve as chaves das que saíram. */
async function attachImages(db: Db, userId: string, listingId: number, ids: string[]) {
  const removed = await rows<{ key: string; thumb_key: string }>(
    "DELETE FROM images WHERE listing_id = $1 AND id <> ALL($2::uuid[]) RETURNING key, thumb_key", [listingId, ids], db);
  const attached = await rows(
    `UPDATE images i SET listing_id = $1, position = o.ord FROM unnest($2::uuid[]) WITH ORDINALITY AS o(id, ord)
     WHERE i.id = o.id AND i.user_id = $3 AND (i.listing_id IS NULL OR i.listing_id = $1) RETURNING i.id`,
    [listingId, ids, userId], db);
  if (attached.length !== ids.length) throw new HttpError(400, "Uma das fotos expirou. Envie as fotos de novo.", { images: "Envie as fotos de novo" });
  return removed.flatMap(i => [i.key, i.thumb_key]);
}

const COLUMNS = ["category", "subcategory", "title", "description", "attrs", "quantity", "price_hour", "price_day", "price_week",
  "price_month", "deposit", "condo_fee", "iptu", "delivery", "city_id", "zone", "neighborhood", "cep", "phone", "search_text"];
const values = (v: Input, search: string) => [v.category, v.subcategory, v.title, v.description,
  JSON.stringify(Object.fromEntries(Object.entries(v.attrs).filter(([, x]) => x.length))), v.quantity, v.priceHour, v.priceDay, v.priceWeek,
  v.priceMonth, v.deposit, v.condoFee, v.iptu, v.delivery, v.cityId, v.zone, v.neighborhood, v.cep || null, v.phone, search];

export async function createListing(userId: string, input: Input): Promise<number> {
  return tx(async db => {
    const row = await one<{ id: number }>(
      `INSERT INTO listings (user_id, ${COLUMNS.join(", ")}) VALUES ($1, ${COLUMNS.map((_, i) => `$${i + 2}`).join(", ")}) RETURNING id`,
      [userId, ...values(input, await searchText(input, db))], db);
    await attachImages(db, userId, row!.id, input.images);
    await record(db, row!.id, userId, "created", input.title);
    return row!.id;
  });
}

const publishLimiter = limitByUser("publicar", 60, 40, "Muitos anúncios em pouco tempo. Tente de novo em uma hora.");
listingsRouter.post("/", publishLimiter, async (req, res) => {
  const userId = await requireVerified(req);
  res.status(201).json({ id: await createListing(userId, parse(listingInput, req.body)) });
});

const notMine = () => new HttpError(404, "Anúncio não encontrado na sua conta.");

const editLimiter = limitByUser("editar", 60, 120, "Muitas alterações em pouco tempo. Tente de novo em uma hora.");
listingsRouter.put("/:id", editLimiter, async (req, res) => {
  const userId = await requireUser(req), id = idParam(req);
  const input = parse(listingInput, req.body);
  const removed = await tx(async db => {
    const before = await snapshot(db, id, userId);
    if (!before) throw notMine();
    await db.query(
      `UPDATE listings SET ${COLUMNS.map((c, i) => `${c} = $${i + 3}`).join(", ")}, updated_at = now()
       WHERE id = $1 AND user_id = $2`, [id, userId, ...values(input, await searchText(input, db))]);
    const removed = await attachImages(db, userId, id, input.images);
    const changes = diff(before, await snapshot(db, id, userId));
    if (changes.length) await record(db, id, userId, "edited", input.title, changes);
    return removed;
  });
  await deleteImages(removed);
  res.json({ id });
});

listingsRouter.get("/:id/history", async (req, res) => {
  const viewer = await currentUserId(req), id = idParam(req), admin = await isAdmin(viewer);
  const l = await one<{ insider: boolean }>(
    `SELECT coalesce(user_id = $2 OR EXISTS (SELECT 1 FROM conversations c WHERE c.listing_id = l.id AND c.renter_id = $2), false) AS insider
     FROM listings l WHERE id = $1 AND (status = 'active' OR user_id = $2 OR $3)`, [id, viewer, admin]);
  if (!l) throw new HttpError(404, "Este anúncio não está mais disponível.");
  res.json({ events: await publicHistory(id, l.insider || admin) });
});

listingsRouter.patch("/:id/status", async (req, res) => {
  const userId = await requireUser(req);
  const { status } = parse(z.object({ status: z.enum(["active", "paused"]) }), req.body);
  const id = idParam(req);
  await tx(async db => {
    const l = await one<{ status: string; title: string }>("SELECT status, title FROM listings WHERE id = $1 AND user_id = $2 FOR UPDATE", [id, userId], db);
    if (!l) throw notMine();
    if (l.status === "removed") throw new HttpError(409, "Este anúncio foi removido pela moderação.");
    if (l.status === status) return;
    await db.query("UPDATE listings SET status = $2 WHERE id = $1", [id, status]);
    await record(db, id, userId, status === "paused" ? "paused" : "resumed", l.title);
  });
  res.json({ ok: true });
});

listingsRouter.delete("/:id", async (req, res) => {
  const userId = await requireUser(req), id = idParam(req);
  const keys = await tx(async db => {
    const last = await snapshot(db, id, userId);
    if (!last) throw notMine();
    // Trava as conversas: um negócio confirmado neste instante não escapa da conferência.
    const deals = await rows<{ until: string | null }>(`SELECT (${HELD_UNTIL})::text AS until FROM conversations d WHERE listing_id = $1 FOR UPDATE`, [id], db);
    const until = deals.flatMap(d => d.until ?? []).sort().at(-1);
    if (until) throw new HttpError(409, `Este anúncio tem aluguel em andamento ou avaliação em aberto. Pode ser excluído depois de ${brDate(until)}, ou antes, se o cliente já tiver avaliado. Para tirar do ar, use Pausar.`);
    await record(db, id, userId, "deleted", last.get("title")!.value!, diff(last));
    const images = await rows<{ key: string; thumb_key: string }>("SELECT key, thumb_key FROM images WHERE listing_id = $1", [id], db);
    await db.query("DELETE FROM listings WHERE id = $1", [id]);
    return images.flatMap(i => [i.key, i.thumb_key]);
  });
  await deleteImages(keys);
  res.json({ ok: true });
});

const setFavorite = (on: boolean) => async (req: Request, res: { json: (b: unknown) => unknown }) => {
  const userId = await requireUser(req), id = idParam(req);
  if (on) await pool.query("INSERT INTO favorites (user_id, listing_id) SELECT $1, id FROM listings WHERE id = $2 ON CONFLICT DO NOTHING", [userId, id]);
  else await pool.query("DELETE FROM favorites WHERE user_id = $1 AND listing_id = $2", [userId, id]);
  res.json({ ok: true });
};
listingsRouter.put("/:id/favorite", setFavorite(true));
listingsRouter.delete("/:id/favorite", setFavorite(false));

meRouter.get("/listings", async (req, res) => {
  const userId = await requireUser(req);
  const items = await rows<CardRow>(`SELECT ${cardColumns("$1")}, (SELECT max(d.rent_to)::text FROM conversations d WHERE d.listing_id = l.id AND ${RENTED}) AS "rentedUntil",
    (SELECT max(${HELD_UNTIL})::text FROM conversations d WHERE d.listing_id = l.id) AS "heldUntil"
    ${FROM} WHERE l.user_id = $1 ORDER BY l.created_at DESC, l.id DESC`, [userId]);
  res.json({ items: items.map(toCard) });
});
meRouter.get("/favorites", async (req, res) => {
  const userId = await requireUser(req);
  const items = await rows<CardRow>(
    `SELECT ${cardColumns("$1")} ${FROM} JOIN favorites fav ON fav.listing_id = l.id AND fav.user_id = $1
     WHERE l.status = 'active' ORDER BY fav.created_at DESC`, [userId]);
  res.json({ items: items.map(toCard) });
});
