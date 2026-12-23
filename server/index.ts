import { deleteOldAccessLogs } from "./access-log";
import { createApp } from "./app";
import { config } from "./config";
import { pool } from "./db";
import { deleteExpiredTokens } from "./routes/auth";
import { deleteOldReports } from "./routes/reports";
import { cleanup } from "./routes/uploads";

const server = createApp().listen(config.port, () => {
  console.log(`API em http://localhost:${config.port} · fotos em ${config.r2 ? `R2 (${config.r2.bucket})` : "./uploads"}`);
});

const runCleanup = () => {
  for (const task of [cleanup, deleteOldAccessLogs, deleteOldReports, deleteExpiredTokens]) void task().catch((err: unknown) => console.error("limpeza falhou:", err));
};
runCleanup();
setInterval(runCleanup, 60 * 60_000).unref();

for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, () => server.close(() => void pool.end()));
