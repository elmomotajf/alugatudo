import { randomUUID } from "node:crypto";
import express, { Router } from "express";
import sharp from "sharp";
import { requireVerified } from "../auth";
import { background } from "../background";
import { config } from "../config";
import { one, pool, rows } from "../db";
import { HttpError } from "../http";
import { isPhoto } from "../image-type";
import { limitByUser } from "../rate-limit";
import { drainPhotoQueue } from "../photo-queue";
import { deleteImages, publicUrl, putImage } from "../storage";

export const uploadsRouter = Router();
const MAX_DRAFTS = 20;
// Aparece na hora e serve de origem para o AVIF da fila, por isso não é comprimida ao máximo aqui.
const WEBP = { quality: 80, smartSubsample: true };

// A sessão é conferida antes de ler o corpo: visitante anônimo não ocupa memória com 12 MB.
const uploadLimiter = limitByUser("fotos", 60, 150, "Muitas fotos em pouco tempo. Tente de novo em uma hora.");
uploadsRouter.post("/", uploadLimiter, async (req, _res, next) => {
  await requireVerified(req);
  if (!config.photos) throw new HttpError(503, "O envio de fotos ainda não está ligado.");
  next();
},
  express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "12mb" }),
  async (req, res) => {
    const userId = await requireVerified(req);
    if (!Buffer.isBuffer(req.body) || !isPhoto(req.body)) throw new HttpError(415, "Envie uma foto JPG, PNG ou WebP.");
    const drafts = await one<{ n: number }>("SELECT count(*)::int AS n FROM images WHERE user_id = $1 AND listing_id IS NULL", [userId]);
    if (drafts!.n >= MAX_DRAFTS) throw new HttpError(429, "Você tem muitas fotos sem anúncio. Publique o anúncio ou tente amanhã.");

    let full: Buffer, thumb: Buffer;
    try {
      // Reprocessar descarta o EXIF, que costuma trazer o GPS da casa do anunciante.
      const base = sharp(req.body, { limitInputPixels: 60_000_000 }).rotate();
      [full, thumb] = await Promise.all([
        base.clone().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp(WEBP).toBuffer(),
        base.clone().resize(480, 480, { fit: "inside", withoutEnlargement: true }).webp(WEBP).toBuffer(),
      ]);
    } catch {
      throw new HttpError(422, "Não conseguimos ler esta foto. Tente outro arquivo.");
    }
    const id = randomUUID();
    const key = `anuncios/${id}.webp`, thumbKey = `anuncios/${id}-mini.webp`;
    // Registro antes do arquivo: se o envio cair no meio, a limpeza diária sabe o que apagar.
    await pool.query("INSERT INTO images (id, user_id, key, thumb_key) VALUES ($1, $2, $3, $4)", [id, userId, key, thumbKey]);
    await Promise.all([putImage(key, full), putImage(thumbKey, thumb)]);
    background("fila de fotos", drainPhotoQueue());
    res.status(201).json({ photo: { id, url: publicUrl(key), thumb: publicUrl(thumbKey) } });
  });

/** Apaga fotos enviadas há mais de um dia que nunca viraram anúncio, e sessões vencidas. */
export async function cleanup() {
  const old = await rows<{ key: string; thumb_key: string }>(
    "DELETE FROM images WHERE listing_id IS NULL AND created_at < now() - interval '1 day' RETURNING key, thumb_key");
  await deleteImages(old.flatMap(i => [i.key, i.thumb_key]));
  await pool.query("DELETE FROM sessions WHERE expires_at < now()");
}
