import { createApp } from "./app";
import { config } from "./config";
import { pool } from "./db";
import { cleanup } from "./routes/uploads";

const server = createApp().listen(config.port, () => {
  console.log(`API em http://localhost:${config.port} · fotos em ${config.r2 ? `R2 (${config.r2.bucket})` : "./uploads"}`);
});

const runCleanup = () => void cleanup().catch(err => console.error("limpeza falhou:", err));
runCleanup();
setInterval(runCleanup, 60 * 60_000).unref();

for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, () => server.close(() => void pool.end()));
