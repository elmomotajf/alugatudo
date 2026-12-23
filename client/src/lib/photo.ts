const SMALL = 1024 * 1024, LIMIT = 3 * 1024 * 1024, SIDE = 2000;

/** Reduz foto grande no aparelho: envia mais rápido no celular e cabe no limite de 4,5 MB por pedido da Vercel. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  if (file.size <= SMALL) return file;
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) throw new Error("Não conseguimos ler esta foto. Tente outro arquivo.");
  const scale = Math.min(1, SIDE / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d")!;
  // JPG não tem transparência: sem o fundo, ela viraria preto.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  for (const quality of [0.88, 0.7, 0.5]) {
    const blob = await new Promise<Blob | null>(ok => canvas.toBlob(ok, "image/jpeg", quality));
    if (blob && blob.size <= LIMIT) return blob;
  }
  throw new Error("Foto grande demais. Tente outra.");
}
