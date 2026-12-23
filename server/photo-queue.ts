import sharp from "sharp";
import { config } from "./config";
import { one, rows } from "./db";
import { avifKey, deleteImages, getImage, putImage } from "./storage";

const MAX_TRIES = 5;
/** Folga dentro do limite de 60 s da função na Vercel: não começa foto nova depois disto. */
const BUDGET_MS = 30_000;
let running = false;

/**
 * Pega a próxima foto e já marca a tentativa seguinte. Se o processo cair no meio, ela volta sozinha.
 * SKIP LOCKED: duas cópias do servidor nunca pegam a mesma foto.
 */
const claim = () => one<{ id: string; key: string; thumb_key: string }>(
  `UPDATE images SET avif_tries = avif_tries + 1, avif_next = now() + interval '2 minutes' * (avif_tries + 1)
   WHERE id = (SELECT id FROM images WHERE NOT avif AND avif_tries < ${MAX_TRIES} AND avif_next <= now()
               ORDER BY avif_next LIMIT 1 FOR UPDATE SKIP LOCKED)
   RETURNING id, key, thumb_key`);

async function convert(key: string, quality: number) {
  // Esforço 3: no 4 a conversão leva cinco vezes mais tempo e o arquivo sai do mesmo tamanho.
  await putImage(avifKey(key), await sharp(await getImage(key)).avif({ quality, effort: 3 }).toBuffer());
}

/** Converte as fotos pendentes, uma por vez para não disputar processador com as visitas. */
export async function drainPhotoQueue() {
  if (running || !config.photos) return;
  running = true;
  const start = Date.now();
  try {
    for (let photo; Date.now() - start < BUDGET_MS && (photo = await claim());) {
      const { id, key, thumb_key } = photo;
      try {
        await convert(key, 55);
        await convert(thumb_key, 50);
        // Só passa a ser servida com os dois arquivos prontos. Se foi apagada enquanto isso, não deixa sobra.
        const saved = await rows("UPDATE images SET avif = true WHERE id = $1 RETURNING id", [id]);
        if (!saved.length) await deleteImages([key, thumb_key]);
      } catch (err) {
        console.error("conversão da foto falhou, nova tentativa depois:", id, err);
      }
    }
  } finally {
    running = false;
  }
}
