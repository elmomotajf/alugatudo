import sharp from "sharp";
import { expect, it } from "vitest";
import { isPhoto } from "./image-type";

it("aceita só JPG, PNG e WebP, pelo conteúdo", async () => {
  const img = () => sharp({ create: { width: 8, height: 8, channels: 3, background: "red" } });
  for (const b of [img().jpeg(), img().png(), img().webp()]) expect(isPhoto(await b.toBuffer())).toBe(true);
  for (const b of [img().tiff(), img().gif(), img().avif()]) expect(isPhoto(await b.toBuffer())).toBe(false);
  for (const t of ['<svg xmlns="http://www.w3.org/2000/svg"/>', "%PDF-1.7", "", "RIFF0000AVI "]) expect(isPhoto(Buffer.from(t))).toBe(false);
});
