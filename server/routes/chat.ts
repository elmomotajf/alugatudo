import { Router } from "express";
import { z } from "zod";
import type { ChatMessage, ConversationSummary } from "../../shared/listing";
import { requireUser, requireVerified } from "../auth";
import { one, pool, rows, tx } from "../db";
import { HttpError, idParam, parse } from "../http";
import { limitByUser } from "../rate-limit";
import { photoUrl } from "../storage";

export const chatRouter = Router();
const body = z.object({ body: z.string().trim().min(1, "Escreva uma mensagem").max(2000, "Mensagem longa demais") });
const limiter = limitByUser("chat", 1, 30, "Muitas mensagens seguidas. Espere um minuto.");

const SUMMARY = `
  SELECT c.id, l.id AS "listingId", l.title AS "listingTitle", l.category, o.name AS "otherName",
    m.body AS "lastMessage", m.created_at AS "lastAt",
    (SELECT thumb_key FROM images i WHERE i.listing_id = l.id ORDER BY i.position LIMIT 1) AS thumb,
    (SELECT avif FROM images i WHERE i.listing_id = l.id ORDER BY i.position LIMIT 1) AS "thumbAvif",
    (SELECT count(*)::int FROM messages x WHERE x.conversation_id = c.id AND x.sender_id <> $1 AND x.read_at IS NULL) AS unread
  FROM conversations c JOIN listings l ON l.id = c.listing_id
  JOIN users o ON o.id = CASE WHEN c.owner_id = $1 THEN c.renter_id ELSE c.owner_id END
  JOIN LATERAL (SELECT body, created_at FROM messages WHERE conversation_id = c.id ORDER BY id DESC LIMIT 1) m ON true
  WHERE (c.owner_id = $1 OR c.renter_id = $1)`;
type SummaryRow = ConversationSummary & { thumbAvif: boolean | null };
const toSummary = ({ thumbAvif, ...c }: SummaryRow): ConversationSummary => ({ ...c, thumb: c.thumb && photoUrl(c.thumb, thumbAvif === true) });

chatRouter.get("/", async (req, res) => {
  const list = await rows<SummaryRow>(`${SUMMARY} ORDER BY m.created_at DESC`, [await requireUser(req)]);
  res.json({ conversations: list.map(toSummary) });
});

chatRouter.get("/:id", async (req, res) => {
  const userId = await requireUser(req), id = idParam(req);
  const conversation = await one<SummaryRow>(`${SUMMARY} AND c.id = $2`, [userId, id]);
  if (!conversation) throw new HttpError(404, "Conversa não encontrada.");
  await pool.query("UPDATE messages SET read_at = now() WHERE conversation_id = $1 AND sender_id <> $2 AND read_at IS NULL", [id, userId]);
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
