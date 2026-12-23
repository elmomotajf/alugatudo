import { createApp } from "./app";
import { runCleanup } from "./cleanup";
import { config } from "./config";
import { pool } from "./db";
import { drainPhotoQueue } from "./photo-queue";

const server = createApp().listen(config.port, () => {
  console.log(`API em http://localhost:${config.port} · fotos em ${config.r2 ? `R2 (${config.r2.bucket})` : "./uploads"}`);
});

void runCleanup();
setInterval(() => void runCleanup(), 60 * 60_000).unref();

// O envio já aciona a fila; isto refaz o que falhou ou ficou pela metade.
const drain = () => void drainPhotoQueue().catch((err: unknown) => console.error("fila de fotos:", err));
drain();
setInterval(drain, 60_000).unref();

for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, () => server.close(() => void pool.end()));
