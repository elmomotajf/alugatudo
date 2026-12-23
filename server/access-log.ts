import type { NextFunction, Request, Response } from "express";
import { background } from "./background";
import { config } from "./config";
import { pool } from "./db";

const WINDOW = 10 * 60_000;
const recent = new Map<string, number>();

/** Navegação e pedidos recusados entram uma vez a cada 10 minutos por IP e conta: bastam para provar o uso e não incham o banco. */
function repeated(key: string, now: number) {
  if (now - (recent.get(key) ?? 0) < WINDOW) return true;
  if (recent.size > 20_000) for (const [k, t] of recent) if (now - t >= WINDOW) recent.delete(k);
  recent.set(key, now);
  return false;
}

function sourcePort(req: Request) {
  // Atrás de proxy, a porta do socket é a do proxy: só vale a que ele informar.
  const value = Number(config.clientPortHeader ? req.get(config.clientPortHeader) : config.trustProxy ? NaN : req.socket.remotePort);
  return Number.isInteger(value) && value > 0 && value < 65_536 ? value : null;
}

/**
 * Registra data, hora, IP, porta, conta e ação. Nunca o conteúdo: nem corpo, nem texto buscado.
 * Grava depois da resposta e não a derruba se falhar.
 */
export function accessLog(req: Request, res: Response, next: NextFunction) {
  const port = sourcePort(req), ip = req.ip ?? null, path = req.originalUrl.split("?")[0]!.slice(0, 120);
  // Registrado já no início: na Vercel, o que começa depois da resposta não é esperado.
  background("registro de acesso", new Promise<void>(done => res.once("close", done)).then(async () => {
    const userId = (res.locals.userId as string | undefined) ?? null, status = res.statusCode;
    const act = !["GET", "HEAD", "OPTIONS"].includes(req.method) || path.endsWith("/phone") || path.startsWith("/api/admin/identities/");
    if ((!act || status >= 400) && repeated(`${ip}|${userId}|${act ? status : "acesso"}`, Date.now())) return;
    await pool.query("INSERT INTO access_logs (ip, port, user_id, action, status) VALUES ($1, $2, $3, $4, $5)",
      [ip, port, userId, act ? `${req.method} ${path}` : "acesso", status]);
  }));
  next();
}

export const deleteOldAccessLogs = () => pool.query("DELETE FROM access_logs WHERE at < now() - interval '6 months'");
