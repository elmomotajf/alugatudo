import fs from "node:fs/promises";
import path from "node:path";
import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { config } from "./config";

export const LOCAL_DIR = path.resolve("uploads");

const r2 = config.r2 && new S3Client({
  region: "auto",
  endpoint: config.r2.endpoint,
  forcePathStyle: true,
  credentials: { accessKeyId: config.r2.accessKeyId, secretAccessKey: config.r2.secretAccessKey },
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

export const publicUrl = (key: string) => (config.r2 ? `${config.r2.publicUrl}/${key}` : `/uploads/${key}`);

/** Toda foto tem o WebP original e, depois da fila, uma cópia AVIF com o mesmo nome. */
export const avifKey = (key: string) => key.replace(/\.webp$/, ".avif");
export const photoUrl = (key: string, avif: boolean) => publicUrl(avif ? avifKey(key) : key);

export async function getImage(key: string): Promise<Buffer> {
  if (!r2) return fs.readFile(path.join(LOCAL_DIR, key));
  const { Body } = await r2.send(new GetObjectCommand({ Bucket: config.r2!.bucket, Key: key }));
  return Buffer.from(await Body!.transformToByteArray());
}

export async function putImage(key: string, body: Buffer) {
  if (r2) {
    await r2.send(new PutObjectCommand({
      Bucket: config.r2!.bucket, Key: key, Body: body, ContentType: key.endsWith(".avif") ? "image/avif" : "image/webp",
      // A chave é única por foto e nunca é reescrita.
      CacheControl: "public, max-age=31536000, immutable",
    }));
    return;
  }
  const file = path.join(LOCAL_DIR, key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, body);
}

/** Falha ao apagar não pode desfazer a operação do usuário: sobra um arquivo órfão e fica no log. */
export async function deleteImages(originals: string[]) {
  const keys = originals.flatMap(k => [k, avifKey(k)]);
  try {
    if (!keys.length) return;
    if (!r2) return void (await Promise.all(keys.map(k => fs.rm(path.join(LOCAL_DIR, k), { force: true }))));
    for (let i = 0; i < keys.length; i += 1000)
      await r2.send(new DeleteObjectsCommand({
        Bucket: config.r2!.bucket, Delete: { Objects: keys.slice(i, i + 1000).map(Key => ({ Key })), Quiet: true },
      }));
  } catch (err) {
    console.error("falha ao apagar imagens", keys, err);
  }
}
