import express, { Router, type Request } from "express";
import sharp, { type Sharp } from "sharp";
import { z } from "zod";
import { formatCnpj, formatCpf } from "../../shared/document";
import { IDENTITY_PARTS, identityDecision, type IdentityPart, type IdentityRequest, type Profile, type Review } from "../../shared/profile";
import { currentUserId, requireAdmin, requireUser, requireVerified } from "../auth";
import { background } from "../background";
import { config } from "../config";
import { one, pool, rows } from "../db";
import { HttpError, parse } from "../http";
import { isPhoto } from "../image-type";
import { sendMail } from "../mail";
import { personJson, toPerson, type PersonRow } from "../person";
import { limitByUser } from "../rate-limit";

export const usersRouter = Router();
export const profileRouter = Router();
export const identityAdminRouter = Router();

const userParam = (req: Request) => {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) throw new HttpError(404, "Perfil não encontrado.");
  return id.data;
};

usersRouter.get("/:id", async (req, res) => {
  const id = userParam(req), viewer = await currentUserId(req);
  const row = await one<{ person: PersonRow; bio: string | null; emailVerified: boolean; listings: number }>(
    `SELECT ${personJson("u")} AS person, u.bio, u.email_verified_at IS NOT NULL AS "emailVerified",
       (SELECT count(*)::int FROM listings l WHERE l.user_id = u.id AND l.status = 'active') AS listings
     FROM users u WHERE u.id = $1 AND u.suspended_reason IS NULL`, [id]);
  if (!row) throw new HttpError(404, "Este perfil não existe ou não está mais disponível.");
  const list = await rows<Review>(
    `SELECT r.id, r.rating, r.comment, r.listing_title AS "listingTitle", r.as_owner AS "asOwner", r.created_at AS "createdAt",
       a.id AS "authorId", a.name AS "authorName", r.author_id IS NOT DISTINCT FROM $2::uuid AND $2 IS NOT NULL AS mine
     FROM reviews r LEFT JOIN users a ON a.id = r.author_id AND a.suspended_reason IS NULL WHERE r.subject_id = $1 ORDER BY r.id DESC LIMIT 50`, [id, viewer]);
  const { person, ...rest } = row;
  const profile: Profile = { ...toPerson(person), ...rest, mine: viewer === id, list };
  res.json({ profile });
});

usersRouter.get("/:id/photo", async (req, res) => {
  const photo = await one<{ data: Buffer }>(
    "SELECT p.data FROM user_photos p JOIN users u ON u.id = p.user_id WHERE p.user_id = $1 AND u.suspended_reason IS NULL", [userParam(req)]);
  if (!photo) throw new HttpError(404, "Sem foto.");
  // O endereço muda a cada troca de foto. Um dia, e não para sempre, para uma foto removida sumir também dos caches.
  res.set("Cache-Control", "public, max-age=86400").type("image/webp").send(photo.data);
});

const uploadLimiter = limitByUser("perfil", 60, 30, "Muitas fotos em pouco tempo. Tente de novo em uma hora.");
const rawPhoto = express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "12mb" });
async function readPhoto(req: Request, resize: (img: Sharp) => Sharp): Promise<Buffer> {
  if (!Buffer.isBuffer(req.body) || !isPhoto(req.body)) throw new HttpError(415, "Envie uma foto JPG, PNG ou WebP.");
  // Reprocessar descarta os dados ocultos do arquivo, como o GPS.
  return resize(sharp(req.body, { limitInputPixels: 60_000_000 }).rotate()).webp({ quality: 82 }).toBuffer()
    .catch(() => { throw new HttpError(422, "Não conseguimos ler esta foto. Tente outro arquivo."); });
}

profileRouter.put("/photo", uploadLimiter, async (req, _res, next) => { await requireVerified(req); next(); }, rawPhoto, async (req, res) => {
  const id = await requireVerified(req);
  const data = await readPhoto(req, img => img.resize(320, 320, { fit: "cover", position: "attention" }));
  await pool.query(
    "INSERT INTO user_photos (user_id, data) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET data = excluded.data, version = gen_random_uuid()", [id, data]);
  res.json({ ok: true });
});
profileRouter.delete("/photo", async (req, res) => {
  await pool.query("DELETE FROM user_photos WHERE user_id = $1", [await requireUser(req)]);
  res.json({ ok: true });
});

const partParam = (req: Request) => {
  const part = IDENTITY_PARTS.find(p => p === req.params.part);
  if (!part) throw new HttpError(404, "Não encontrado.");
  return part;
};
profileRouter.put("/identity/:part", uploadLimiter, async (req, _res, next) => { partParam(req); await requireVerified(req); next(); }, rawPhoto, async (req, res) => {
  const id = await requireVerified(req), part: IdentityPart = partParam(req);
  const data = await readPhoto(req, img => img.resize(1800, 1800, { fit: "inside", withoutEnlargement: true }));
  // Quem já foi aprovado ou está na fila não troca as fotos; quem foi recusado recomeça.
  const saved = await one(
    `INSERT INTO identity_checks AS i (user_id, ${part}) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET ${part} = excluded.${part}, status = 'draft', updated_at = now()
     WHERE i.status IN ('draft', 'rejected') RETURNING user_id`, [id, data]);
  if (!saved) throw new HttpError(409, "Sua identidade já foi enviada.");
  res.json({ ok: true });
});
profileRouter.post("/identity", async (req, res) => {
  const id = await requireVerified(req);
  parse(z.object({ consent: z.literal(true, "É preciso autorizar o uso das fotos") }), req.body);
  if (!(await one(
    `UPDATE identity_checks SET status = 'pending', note = NULL, consent_at = now(), updated_at = now()
     WHERE user_id = $1 AND status = 'draft' AND document IS NOT NULL AND selfie IS NOT NULL RETURNING user_id`, [id])))
    throw new HttpError(400, "Envie as duas fotos: a do documento e a sua.");
  res.json({ ok: true });
});
// Desistir apaga as fotos na hora.
profileRouter.delete("/identity", async (req, res) => {
  await pool.query("DELETE FROM identity_checks WHERE user_id = $1 AND status IN ('draft', 'pending')", [await requireUser(req)]);
  res.json({ ok: true });
});

identityAdminRouter.use(async (req, _res, next) => { await requireAdmin(req); next(); });
identityAdminRouter.get("/", async (_req, res) => {
  const list = await rows<IdentityRequest>(
    `SELECT u.id AS "userId", u.name, u.legal_name AS "legalName", u.account_type AS "accountType", u.document, i.updated_at AS "sentAt"
     FROM identity_checks i JOIN users u ON u.id = i.user_id WHERE i.status = 'pending' ORDER BY i.updated_at LIMIT 50`);
  res.json({ requests: list.map(r => ({ ...r, document: r.accountType === "pj" ? formatCnpj(r.document) : formatCpf(r.document) })) });
});
identityAdminRouter.get("/:id/:part", async (req, res) => {
  const part = partParam(req);
  const row = await one<{ data: Buffer }>(`SELECT ${part} AS data FROM identity_checks WHERE user_id = $1 AND status = 'pending'`, [userParam(req)]);
  if (!row) throw new HttpError(404, "Este pedido já foi analisado.");
  res.type("image/webp").send(row.data);
});
identityAdminRouter.post("/:id", async (req, res) => {
  const adminId = await requireAdmin(req), id = userParam(req);
  const input = parse(identityDecision, req.body), approved = input.action === "approve";
  if (adminId === id) throw new HttpError(403, "Outra pessoa da moderação precisa analisar a sua identidade.");
  const user = await one<{ email: string }>(
    `WITH i AS (UPDATE identity_checks SET status = $2, note = $3, document = NULL, selfie = NULL, updated_at = now(), resolved_by = $4
       WHERE user_id = $1 AND status = 'pending' RETURNING user_id)
     UPDATE users u SET identity_verified_at = CASE WHEN $2 = 'approved' THEN now() END FROM i WHERE u.id = i.user_id RETURNING u.email`,
    [id, approved ? "approved" : "rejected", approved ? null : input.note, adminId]);
  if (!user) throw new HttpError(409, "Este pedido já foi analisado.");
  res.json({ ok: true });
  if (config.mail) background("aviso de identidade", sendMail({ to: user.email, subject: approved ? "Identidade confirmada no AlugaTudo" : "Sua identidade não foi confirmada", text: approved
    ? `Olá!\n\nConfirmamos sua identidade. O selo já aparece no seu perfil, e as fotos que você enviou foram apagadas.\n\n${config.appOrigin}/conta`
    : `Olá!\n\nNão conseguimos confirmar sua identidade.\n\nMotivo: ${input.note}\n\nAs fotos foram apagadas. Você pode enviar outras em ${config.appOrigin}/conta.` }));
});

/** Fotos esquecidas não ficam guardadas: rascunho some em 1 dia, e pedido sem análise, em 30. */
export async function deleteOldIdentityPhotos() {
  await pool.query("DELETE FROM identity_checks WHERE status = 'draft' AND updated_at < now() - interval '1 day'");
  await pool.query(`UPDATE identity_checks SET status = 'rejected', document = NULL, selfie = NULL, updated_at = now(),
    note = 'Não conseguimos analisar a tempo, e as fotos foram apagadas. Envie de novo, por favor.' WHERE status = 'pending' AND updated_at < now() - interval '30 days'`);
}
