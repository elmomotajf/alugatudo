import { deleteOldAccessLogs } from "./access-log";
import { deleteOldHistory } from "./listing-history";
import { deleteOldHits } from "./rate-limit";
import { deleteExpiredTokens } from "./routes/auth";
import { deleteOldReports } from "./routes/reports";
import { deleteOldIdentityPhotos } from "./routes/users";
import { cleanup } from "./routes/uploads";

/** Apaga o que venceu. Uma falha não impede as outras tarefas. */
export async function runCleanup() {
  for (const task of [cleanup, deleteOldAccessLogs, deleteOldReports, deleteExpiredTokens, deleteOldHits, deleteOldIdentityPhotos, deleteOldHistory])
    await task().catch((err: unknown) => console.error("limpeza falhou:", err));
}
