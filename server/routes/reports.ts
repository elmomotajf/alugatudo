import { Router } from "express";
import { z } from "zod";
import { reportInput, resolveInput, type Report } from "../../shared/moderation";
import { requireAdmin, requireUser } from "../auth";
import { one, pool, rows, tx } from "../db";
import { HttpError, idParam, parse } from "../http";
import { userHistory } from "../listing-history";
import { limitByUser } from "../rate-limit";

export const reportsRouter = Router();
export const adminRouter = Router();

const limiter = limitByUser("denuncia", 60, 30, "Muitas denúncias em pouco tempo. Tente de novo em uma hora.");

reportsRouter.post("/", limiter, async (req, res) => {
  const userId = await requireUser(req);
  const input = parse(reportInput, req.body);
  let target: { reportedId: string | null; listingId: number | null; evidence: string } | undefined;
  if (input.listingId) {
    target = await one(
      `SELECT user_id AS "reportedId", id AS "listingId", title || E'\\n\\n' || description AS evidence
       FROM listings WHERE id = $1 AND status = 'active'`, [input.listingId]);
    if (!target) throw new HttpError(404, "Este anúncio não está mais disponível.");
    if (target.reportedId === userId) throw new HttpError(400, "Este anúncio é seu.");
  } else if (input.reviewId) {
    target = await one(
      `SELECT author_id AS "reportedId", NULL AS "listingId", rating || ' de 5. ' || comment AS evidence FROM reviews WHERE id = $1`, [input.reviewId]);
    if (!target) throw new HttpError(404, "Esta avaliação não existe mais.");
    if (target.reportedId === userId) throw new HttpError(400, "Esta avaliação é sua.");
  } else if (input.userId) {
    target = await one(
      `SELECT id AS "reportedId", NULL AS "listingId", 'Nome: ' || name || E'\\n\\n' || coalesce(bio, 'Sem descrição') AS evidence
       FROM users WHERE id = $1 AND suspended_reason IS NULL`, [input.userId]);
    if (!target) throw new HttpError(404, "Este perfil não está mais disponível.");
    if (target.reportedId === userId) throw new HttpError(400, "Este perfil é seu.");
  } else {
    target = await one(
      `SELECT CASE WHEN c.owner_id = $2 THEN c.renter_id ELSE c.owner_id END AS "reportedId",
         CASE WHEN c.renter_id = $2 THEN c.listing_id END AS "listingId",
         (SELECT string_agg(name || ': ' || body, E'\\n' ORDER BY id) FROM
           (SELECT m.id, u.name, m.body FROM messages m JOIN users u ON u.id = m.sender_id
            WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 30) t) AS evidence
       FROM conversations c WHERE c.id = $1 AND (c.owner_id = $2 OR c.renter_id = $2)`, [input.conversationId, userId]);
    if (!target) throw new HttpError(404, "Conversa não encontrada.");
  }
  // Denunciar de novo o mesmo alvo não cria outra: a primeira ainda está na fila.
  await pool.query(
    `INSERT INTO reports (kind, reporter_id, reported_id, listing_id, conversation_id, reason, details, evidence, review_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT DO NOTHING`,
    [input.listingId ? "listing" : input.reviewId ? "review" : input.userId ? "profile" : "conversation", userId, target.reportedId, target.listingId, input.conversationId ?? null, input.reason, input.details, target.evidence, input.reviewId ?? null]);
  res.status(201).json({ ok: true });
});

adminRouter.use(async (req, _res, next) => { await requireAdmin(req); next(); });

const PAGE = 50;
adminRouter.get("/reports", async (req, res) => {
  const open = req.query.situacao !== "resolvidas";
  const where = open ? "p.outcome IS NULL" : "p.outcome IS NOT NULL";
  const [count, reports] = await Promise.all([
    one<{ n: number }>(`SELECT count(*)::int AS n FROM reports p WHERE ${where}`),
    rows<Report>(
      `SELECT p.id, p.kind, p.review_id AS "reviewId", p.reason, p.details, p.evidence, p.outcome, p.created_at AS "createdAt", p.resolved_at AS "resolvedAt",
         a.name AS "resolvedBy", r.name AS "reporterName", u.id AS "reportedId", u.name AS "reportedName", u.suspended_reason IS NOT NULL AS "reportedSuspended",
         (SELECT count(*)::int FROM reports o WHERE o.reported_id = p.reported_id AND o.id <> p.id) AS "otherReports",
         l.id AS "listingId", l.title AS "listingTitle", l.status AS "listingStatus"
       FROM reports p LEFT JOIN users r ON r.id = p.reporter_id LEFT JOIN users u ON u.id = p.reported_id
       LEFT JOIN users a ON a.id = p.resolved_by LEFT JOIN listings l ON l.id = p.listing_id
       WHERE ${where} ORDER BY ${open ? "p.id" : "p.resolved_at DESC, p.id DESC"} LIMIT ${PAGE}`),
  ]);
  res.json({ reports, total: count!.n });
});

adminRouter.post("/reports/:id/resolve", async (req, res) => {
  const adminId = await requireAdmin(req), id = idParam(req);
  const input = parse(resolveInput, req.body);
  await tx(async db => {
    const p = await one<{ review_id: number | null; listing_id: number | null; reported_id: string | null; outcome: string | null }>(
      "SELECT review_id, listing_id, reported_id, outcome FROM reports WHERE id = $1 FOR UPDATE", [id], db);
    if (!p) throw new HttpError(404, "Denúncia não encontrada.");
    if (p.outcome) throw new HttpError(409, "Esta denúncia já foi resolvida.");
    // Quem age sobre o anúncio ou a conta resolve de uma vez todas as denúncias do mesmo alvo.
    const close = (outcome: string, where: string, target: unknown) => db.query(
      `UPDATE reports SET outcome = $1, resolved_at = now(), resolved_by = $2 WHERE outcome IS NULL AND (id = $3 OR ${where})`,
      [outcome, adminId, id, target]);
    if (input.action === "dismiss") return void await close("dismissed", "id = $4", id);
    if (input.action === "remove_review") {
      if (!p.review_id) throw new HttpError(409, "Esta avaliação já foi removida.");
      await close("review_removed", "review_id = $4", p.review_id);
      return void await db.query("DELETE FROM reviews WHERE id = $1", [p.review_id]);
    }
    if (input.action === "remove_listing") {
      if (!(await one("UPDATE listings SET status = 'removed', removed_reason = $2 WHERE id = $1 RETURNING id", [p.listing_id, input.note], db)))
        throw new HttpError(409, "O anúncio já foi excluído pelo dono.");
      return void await close("listing_removed", "listing_id = $4", p.listing_id);
    }
    const u = await one<{ is_admin: boolean }>("SELECT is_admin FROM users WHERE id = $1 FOR UPDATE", [p.reported_id], db);
    if (!u) throw new HttpError(409, "Esta conta não existe mais.");
    if (u.is_admin) throw new HttpError(400, "Contas de moderação não podem ser suspensas por aqui.");
    await db.query("UPDATE users SET suspended_reason = $2 WHERE id = $1", [p.reported_id, input.note]);
    await db.query("DELETE FROM sessions WHERE user_id = $1", [p.reported_id]);
    await db.query("UPDATE listings SET status = 'paused' WHERE user_id = $1 AND status = 'active'", [p.reported_id]);
    await close("user_suspended", "reported_id = $4", p.reported_id);
  });
  res.json({ ok: true });
});

// Volta pausado: o dono decide quando republicar.
adminRouter.post("/listings/:id/restore", async (req, res) => {
  if (!(await one("UPDATE listings SET status = 'paused', removed_reason = NULL WHERE id = $1 AND status = 'removed' RETURNING id", [idParam(req)])))
    throw new HttpError(409, "Este anúncio não está removido.");
  res.json({ ok: true });
});
adminRouter.get("/users/:id/listing-history", async (req, res) => {
  const { id } = parse(z.object({ id: z.uuid() }), req.params);
  res.json({ events: await userHistory(id) });
});
adminRouter.post("/users/:id/restore", async (req, res) => {
  if (!(await one("UPDATE users SET suspended_reason = NULL WHERE id = $1 AND suspended_reason IS NOT NULL RETURNING id", [req.params.id])))
    throw new HttpError(409, "Esta conta não está suspensa.");
  res.json({ ok: true });
});

/** Denúncias resolvidas vencem em 1 ano, como diz a Política de Privacidade. */
export const deleteOldReports = () => pool.query("DELETE FROM reports WHERE resolved_at < now() - interval '1 year'");
