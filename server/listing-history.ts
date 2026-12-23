import { subcategoryById, categoryById } from "../shared/categories";
import { brl, type Attrs } from "../shared/listing";
import type { ListingChange, ListingEvent } from "../shared/history";
import { one, pool, rows, type Db } from "./db";

type Row = {
  title: string; description: string; category: string; subcategory: string; attrs: Attrs; quantity: number; delivery: boolean;
  price_hour: number | null; price_day: number | null; price_week: number | null; price_month: number | null; deposit: number | null; condo_fee: number | null; iptu: number | null;
  city: string; uf: string; zone: string | null; neighborhood: string; cep: string | null; phone: string | null; photos: string[];
};
export type Snapshot = Map<string, { label: string; value: string | null }> & { photos?: string[] };

/** O anúncio em texto, campo a campo, para comparar antes e depois. Trava a linha até o fim da transação. */
export async function snapshot(db: Db, id: number, userId: string): Promise<Snapshot | undefined> {
  const l = await one<Row>(
    `SELECT l.*, c.name AS city, r.uf, ARRAY(SELECT i.id::text FROM images i WHERE i.listing_id = l.id ORDER BY i.position) AS photos
     FROM listings l JOIN cities c ON c.id = l.city_id JOIN regions r ON r.id = c.region_id WHERE l.id = $1 AND l.user_id = $2 FOR UPDATE OF l`, [id, userId], db);
  if (!l) return;
  const money = (v: number | null) => v && brl(v).replace(/\u00a0/g, " ");
  const sub = subcategoryById(l.category, l.subcategory);
  const list: [string, string, string | null | 0][] = [
    ["title", "Título", l.title], ["description", "Descrição", l.description],
    ["category", "Categoria", `${categoryById(l.category)?.name ?? l.category}, ${sub?.name ?? l.subcategory}`],
    ["priceHour", "Preço por hora", money(l.price_hour)], ["priceDay", "Preço por dia", money(l.price_day)], ["priceWeek", "Preço por semana", money(l.price_week)], ["priceMonth", "Preço por mês", money(l.price_month)],
    ["deposit", "Caução", money(l.deposit)], ["condoFee", "Condomínio", money(l.condo_fee)], ["iptu", "IPTU por mês", money(l.iptu)],
    ["quantity", "Quantidade", String(l.quantity)], ["delivery", "Entrega", l.delivery ? "Entrega no local" : "Retirada com o anunciante"],
    ["place", "Lugar", [l.neighborhood, l.zone, l.city, l.uf.toUpperCase()].filter(Boolean).join(", ")],
    ...(sub?.attrs ?? []).map((a): [string, string, string | null] => {
      const v = l.attrs[a.key];
      return [`attrs.${a.key}`, a.label, v?.length ? (Array.isArray(v) ? [...v].sort().join(", ") : `${v}${a.unit ? ` ${a.unit}` : ""}`) : null];
    }),
    ["cep", "CEP", l.cep], ["phone", "Telefone", l.phone],
  ];
  return Object.assign(new Map(list.map(([k, label, value]) => [k, { label, value: value || null }])), { photos: l.photos });
}

const count = (n: number) => (n ? `${n} ${n === 1 ? "foto" : "fotos"}` : null);
export function diff(before: Snapshot, after?: Snapshot): ListingChange[] {
  const changes = [...new Set([...before.keys(), ...(after?.keys() ?? [])])].flatMap(field => {
    const a = before.get(field), b = after?.get(field), from = a?.value ?? null, to = b?.value ?? null;
    return from === to ? [] : [{ field, label: (a ?? b)!.label, from, to }];
  });
  const old = before.photos ?? [], now = after?.photos ?? [];
  const added = now.filter(x => !old.includes(x)).length, removed = old.filter(x => !now.includes(x)).length;
  if (added || removed) changes.push({ field: "photos", label: "Fotos", from: count(old.length), to: after ? [count(now.length) ?? "nenhuma", removed && `${removed} saiu`.replace(/^([2-9]) saiu/, "$1 saíram"), added && `${added} nova${added > 1 ? "s" : ""}`].filter(Boolean).join(", ") : null });
  return changes;
}

export const record = (db: Db, listingId: number, userId: string, action: ListingEvent["action"], title: string, changes: ListingChange[] = []) =>
  db.query("INSERT INTO listing_events (listing_id, user_id, action, title, changes) VALUES ($1, $2, $3, $4, $5)", [listingId, userId, action, title, JSON.stringify(changes)]);

/** Telefone e CEP só a moderação vê. A descrição antiga pode ter dado pessoal: vai só para quem conversa sobre o anúncio. */
export async function publicHistory(listingId: number, insider: boolean): Promise<ListingEvent[]> {
  const list = await rows<ListingEvent>(
    `SELECT id, listing_id AS "listingId", title, action, changes, created_at AS "createdAt" FROM listing_events WHERE listing_id = $1 AND action = 'edited' ORDER BY id DESC LIMIT 100`, [listingId]);
  return list.map(e => ({
    ...e,
    changes: e.changes.filter(c => c.field !== "phone" && c.field !== "cep").map(c => (c.field === "description" && !insider ? { ...c, from: null, to: null, hidden: true } : c)),
  })).filter(e => e.changes.length);
}
export const userHistory = (userId: string) => rows<ListingEvent>(
  `SELECT id, listing_id AS "listingId", title, action, changes, created_at AS "createdAt" FROM listing_events WHERE user_id = $1 ORDER BY id DESC LIMIT 200`, [userId]);

/** Guardado enquanto o anúncio existir e por 1 ano depois da exclusão, como diz a Política de Privacidade. */
export const deleteOldHistory = () => pool.query(
  `DELETE FROM listing_events e WHERE created_at < now() - interval '1 year' AND NOT EXISTS (SELECT 1 FROM listings l WHERE l.id = e.listing_id)
     AND NOT EXISTS (SELECT 1 FROM listing_events n WHERE n.listing_id = e.listing_id AND n.created_at >= now() - interval '1 year')`);
