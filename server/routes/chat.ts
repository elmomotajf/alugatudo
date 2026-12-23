import { Router } from "express";
import { z } from "zod";
import { brDate, type ChatMessage, type ConversationSummary } from "../../shared/listing";
import { rentalPeriod } from "../../shared/history";
import { reviewInput } from "../../shared/profile";
import { requireUser, requireVerified } from "../auth";
import { one, pool, rows, tx } from "../db";
import { HttpError, idParam, parse } from "../http";
import { personJson, toPerson, type PersonRow } from "../person";
import { limitByUser } from "../rate-limit";
import { requireFuture, requireStock, REVIEW_COLUMNS, REVIEW_OPEN } from "../stock";
import { photoUrl } from "../storage";

export const chatRouter = Router();
const body = z.object({ body: z.string().trim().min(1, "Escreva uma mensagem").max(2000, "Mensagem longa demais") });
const limiter = limitByUser("chat", 1, 30, "Muitas mensagens seguidas. Espere um minuto.");

const SUMMARY = `
  SELECT c.id, l.id AS "listingId", l.title AS "listingTitle", l.category, ${personJson("o")} AS person,
    CASE WHEN c.deal_at IS NOT NULL THEN 'done' WHEN c.deal_by IS NULL THEN 'none' WHEN c.deal_by = $1 THEN 'mine' ELSE 'theirs' END AS deal, c.rent_from::text AS "rentFrom", c.rent_to::text AS "rentTo", c.rent_units AS units, l.quantity,
    c.renter_id = $1 AND l.status <> 'removed' AND l.phone IS NOT NULL AS "hasPhone",
    CASE WHEN c.renter_id = $1 THEN ARRAY(SELECT DISTINCT x->>'label' FROM listing_events e, jsonb_array_elements(e.changes) x
      WHERE e.listing_id = l.id AND e.action = 'edited' AND x->>'field' NOT IN ('phone', 'cep')
        AND e.created_at > (SELECT min(created_at) FROM messages WHERE conversation_id = c.id) ORDER BY 1) ELSE '{}' END AS changed,
    EXISTS (SELECT 1 FROM reviews v WHERE v.conversation_id = c.id AND v.author_id = $1) AS reviewed, ${REVIEW_COLUMNS.replace(/\bd\./g, "c.")},
    m.body AS "lastMessage", m.created_at AS "lastAt",
    (SELECT thumb_key FROM images i WHERE i.listing_id = l.id ORDER BY i.position LIMIT 1) AS thumb,
    (SELECT avif FROM images i WHERE i.listing_id = l.id ORDER BY i.position LIMIT 1) AS "thumbAvif",
    (SELECT count(*)::int FROM messages x WHERE x.conversation_id = c.id AND x.sender_id <> $1 AND x.read_at IS NULL) AS unread
  FROM conversations c JOIN listings l ON l.id = c.listing_id
  JOIN users o ON o.id = CASE WHEN c.owner_id = $1 THEN c.renter_id ELSE c.owner_id END
  JOIN LATERAL (SELECT body, created_at FROM messages WHERE conversation_id = c.id ORDER BY id DESC LIMIT 1) m ON true
  WHERE (c.owner_id = $1 OR c.renter_id = $1)`;
type SummaryRow = Omit<ConversationSummary, "other"> & { thumbAvif: boolean | null; person: PersonRow };
const toSummary = ({ thumbAvif, person, ...c }: SummaryRow): ConversationSummary => ({ ...c, other: toPerson(person), thumb: c.thumb && photoUrl(c.thumb, thumbAvif === true) });

chatRouter.get("/", async (req, res) => {
  const list = await rows<SummaryRow>(`${SUMMARY} ORDER BY m.created_at DESC`, [await requireUser(req)]);
  res.json({ conversations: list.map(toSummary) });
});

chatRouter.get("/:id", async (req, res) => {
  const userId = await requireUser(req), id = idParam(req);
  const conversation = await one<SummaryRow>(`${SUMMARY} AND c.id = $2`, [userId, id]);
  if (!conversation) throw new HttpError(404, "Conversa não encontrada.");
  await pool.query("UPDATE messages SET read_at = now() WHERE conversation_id = $1 AND sender_id <> $2 AND read_at IS NULL", [id, userId]);
  await pool.query("UPDATE conversations SET deal_notice = NULL WHERE id = $1 AND deal_notice = $2", [id, userId]);
  const messages = await rows<ChatMessage>(
    `SELECT * FROM (SELECT id, sender_id = $2 AS mine, body, created_at AS "createdAt" FROM messages
     WHERE conversation_id = $1 ORDER BY id DESC LIMIT 300) t ORDER BY id`, [id, userId]);
  res.json({ conversation: toSummary(conversation), messages });
});

chatRouter.post("/", limiter, async (req, res) => {
  const userId = await requireVerified(req);
  const input = parse(body.extend({ listingId: z.number().int().positive().max(2_147_483_647) }), req.body);
  const id = await tx(async db => {
    const l = await one<{ user_id: string }>("SELECT user_id FROM listings WHERE id = $1 AND status = 'active'", [input.listingId], db);
    if (!l) throw new HttpError(404, "Este anúncio não está mais disponível.");
    if (l.user_id === userId) throw new HttpError(400, "Este anúncio é seu.");
    // O DO UPDATE sem efeito existe para o RETURNING devolver a conversa que já existia.
    const c = await one<{ id: number }>(
      `INSERT INTO conversations (listing_id, owner_id, renter_id) VALUES ($1, $2, $3)
       ON CONFLICT (listing_id, renter_id) DO UPDATE SET listing_id = excluded.listing_id RETURNING id`,
      [input.listingId, l.user_id, userId], db);
    await db.query("INSERT INTO messages (conversation_id, sender_id, body) VALUES ($1, $2, $3)", [c!.id, userId, input.body]);
    return c!.id;
  });
  res.status(201).json({ id });
});

chatRouter.post("/:id/messages", limiter, async (req, res) => {
  const userId = await requireVerified(req);
  const input = parse(body, req.body);
  const sent = await one(
    `INSERT INTO messages (conversation_id, sender_id, body)
     SELECT id, $2, $3 FROM conversations WHERE id = $1 AND (owner_id = $2 OR renter_id = $2) RETURNING id`,
    [idParam(req), userId, input.body]);
  if (!sent) throw new HttpError(404, "Conversa não encontrada.");
  res.status(201).json({ ok: true });
});

/** O primeiro propõe as datas e as unidades; quando o outro aceita o mesmo, o negócio fica confirmado. */
chatRouter.post("/:id/deal", limiter, async (req, res) => {
  const userId = await requireVerified(req), id = idParam(req);
  const p = parse(rentalPeriod, req.body);
  await tx(async db => {
    // O anúncio é travado antes da conversa, na mesma ordem da exclusão do anúncio.
    const l = await one<{ id: number }>(
      "SELECT l.id FROM listings l JOIN conversations c ON c.listing_id = l.id WHERE c.id = $1 AND (c.owner_id = $2 OR c.renter_id = $2) FOR UPDATE OF l", [id, userId], db);
    if (!l) throw new HttpError(404, "Conversa não encontrada.");
    const c = await one<{ deal_by: string | null; done: boolean; from: string | null; to: string | null; units: number }>(
      `SELECT deal_by, deal_at IS NOT NULL AS done, rent_from::text AS "from", rent_to::text AS "to", rent_units AS units
       FROM conversations WHERE id = $1 AND (owner_id = $2 OR renter_id = $2) FOR UPDATE`, [id, userId], db);
    if (!c) throw new HttpError(404, "Conversa não encontrada.");
    if (c.done) throw new HttpError(409, "Este negócio já foi confirmado.");
    const confirming = c.deal_by !== null && c.deal_by !== userId;
    if (confirming && (c.from !== p.from || c.to !== p.to || c.units !== p.units)) throw new HttpError(409, "O combinado mudou. Confira de novo antes de confirmar.");
    if (!confirming) await requireFuture(db, p.from);
    await requireStock(db, l.id, id, p);
    await db.query("UPDATE conversations SET deal_by = coalesce(deal_by, $2), rent_from = $3, rent_to = $4, deal_at = CASE WHEN $5 THEN now() END, rent_units = $6, deal_notice = CASE WHEN $5 THEN deal_by END WHERE id = $1", [id, userId, p.from, p.to, confirming, p.units]);
  });
  res.json({ ok: true });
});
chatRouter.delete("/:id/deal", async (req, res) => {
  const userId = await requireUser(req);
  await pool.query("UPDATE conversations SET deal_notice = CASE WHEN deal_by <> $2 THEN deal_by END, deal_by = NULL, rent_from = NULL, rent_to = NULL, rent_units = 1 WHERE id = $1 AND (owner_id = $2 OR renter_id = $2) AND deal_at IS NULL", [idParam(req), userId]);
  res.json({ ok: true });
});

chatRouter.post("/:id/review", limiter, async (req, res) => {
  const userId = await requireVerified(req), id = idParam(req);
  const input = parse(reviewInput, req.body);
  const c = await one<{ done: boolean; open: boolean; reviewState: string; reviewFrom: string | null }>(
    `SELECT d.deal_at IS NOT NULL AS done, ${REVIEW_OPEN} AS open, ${REVIEW_COLUMNS} FROM conversations d WHERE d.id = $1 AND (d.owner_id = $2 OR d.renter_id = $2)`, [id, userId]);
  if (!c) throw new HttpError(404, "Conversa não encontrada.");
  if (!c.done) throw new HttpError(409, "A avaliação abre depois que os dois confirmarem o negócio e o aluguel terminar.");
  if (!c.open) throw new HttpError(409, c.reviewState === "wait" ? `A avaliação abre em ${brDate(c.reviewFrom!)}, depois do aluguel.` : "O prazo de 14 dias para avaliar terminou.");
  const saved = await one(
    `INSERT INTO reviews (conversation_id, author_id, subject_id, as_owner, listing_title, rating, comment)
     SELECT c.id, $2, CASE WHEN c.owner_id = $2 THEN c.renter_id ELSE c.owner_id END, c.owner_id <> $2, l.title, $3, $4
     FROM conversations c JOIN listings l ON l.id = c.listing_id WHERE c.id = $1 ON CONFLICT DO NOTHING RETURNING id`, [id, userId, input.rating, input.comment]);
  if (!saved) throw new HttpError(409, "Você já avaliou este negócio.");
  res.status(201).json({ ok: true });
});
