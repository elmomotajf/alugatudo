import { createApp } from "./app";
import { background } from "./background";
import { runCleanup } from "./cleanup";

/** Entrada na Vercel: não há processo contínuo, então a limpeza pega carona nas visitas, uma vez por hora. */
const app = createApp();
let last = 0;
export default function handler(req: Parameters<typeof app>[0], res: Parameters<typeof app>[1]) {
  if (Date.now() - last > 60 * 60_000) { last = Date.now(); background("limpeza", runCleanup()); }
  return app(req, res);
}
