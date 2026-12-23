import { createApp } from "./app";
import { background } from "./background";
import { runCleanup } from "./cleanup";
import { drainPhotoQueue } from "./photo-queue";

/** Entrada na Vercel: não há processo contínuo, então a limpeza (por hora) e a fila de fotos (por minuto) pegam carona nas visitas. */
const app = createApp();
let last = 0, lastDrain = 0;
export default function handler(req: Parameters<typeof app>[0], res: Parameters<typeof app>[1]) {
  if (Date.now() - last > 60 * 60_000) { last = Date.now(); background("limpeza", runCleanup()); }
  if (Date.now() - lastDrain > 60_000) { lastDrain = Date.now(); background("fila de fotos", drainPhotoQueue()); }
  return app(req, res);
}
