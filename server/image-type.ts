/**
 * Confere os primeiros bytes do arquivo. O leitor de imagens adivinha o formato e aceitaria SVG, PDF, TIFF e outros
 * com o rótulo de JPG: são leitores complexos, com histórico de falhas, que um anúncio nunca precisa usar.
 */
export function isPhoto(b: Buffer): boolean {
  const text = (start: number, end: number) => b.toString("latin1", start, end);
  return text(0, 3) === "\xff\xd8\xff" || text(0, 8) === "\x89PNG\r\n\x1a\n" || (text(0, 4) === "RIFF" && text(8, 12) === "WEBP");
}
