import { ipKeyGenerator, rateLimit, type Options, type Store } from "express-rate-limit";
import type { Request } from "express";
import { currentUserId, sha } from "./auth";
import { config } from "./config";
import { one, pool } from "./db";
import { HttpError } from "./http";

/** Contagem no Postgres: na Vercel há várias cópias do servidor, e em memória cada uma daria o limite inteiro. */
class PgStore implements Store {
  private windowMs = 0;
  constructor(public prefix: string) {}
  init(options: Options) { this.windowMs = options.windowMs; }
  async increment(key: string) {
    const r = await one<{ hits: number; reset_at: Date }>(
      `INSERT INTO rate_limits AS r (key, hits, reset_at) VALUES ($1, 1, now() + $2 * interval '1 millisecond')
       ON CONFLICT (key) DO UPDATE SET hits = CASE WHEN r.reset_at <= now() THEN 1 ELSE r.hits + 1 END,
         reset_at = CASE WHEN r.reset_at <= now() THEN excluded.reset_at ELSE r.reset_at END
       RETURNING hits, reset_at`, [this.prefix + key, this.windowMs]);
    return { totalHits: r!.hits, resetTime: r!.reset_at };
  }
  async decrement(key: string) { await pool.query("UPDATE rate_limits SET hits = hits - 1 WHERE key = $1 AND hits > 0", [this.prefix + key]); }
  async resetKey(key: string) { await pool.query("DELETE FROM rate_limits WHERE key = $1", [this.prefix + key]); }
}

export const limit = (name: string, minutes: number, max: number, message: string) => rateLimit({
  windowMs: minutes * 60_000, limit: max, standardHeaders: true, legacyHeaders: false,
  store: new PgStore(`${name}:`), message: { error: { message } },
});
/**
 * Limite por conta (ou por IP, sem login). Por IP apenas, quem tem muitos endereços multiplicaria o limite com uma conta só,
 * e clientes da mesma operadora, que dividem um IP, gastariam o limite uns dos outros.
 */
export const limitByUser = (name: string, minutes: number, max: number, message: string) => rateLimit({
  windowMs: minutes * 60_000, limit: max, standardHeaders: true, legacyHeaders: false,
  keyGenerator: async (req: Request) => (await currentUserId(req)) ?? ipKeyGenerator(req.ip ?? ""),
  store: new PgStore(`${name}:u:`), message: { error: { message } },
});

/** Teto geral contra robôs e sobrecarga. Em memória, para o próprio limite não custar uma ida ao banco. */
export const floodLimit = rateLimit({
  windowMs: 60_000, limit: config.apiLimit, standardHeaders: false, legacyHeaders: false,
  message: { error: { message: "Muitos acessos seguidos. Espere um minuto e tente de novo." } },
});

const LOGIN_MINUTES = 15, LOGIN_MAX = 30;
const loginKey = (email: string) => `login:${sha(email)}`;
/**
 * Tentativas de senha contra uma mesma conta, venham de onde vierem. Conta igual quando o e-mail não existe, para não revelar isso.
 * O teto é folgado de propósito: baixo demais, qualquer um trancaria a conta dos outros.
 */
export async function countLogin(email: string) {
  const store = new PgStore("");
  store.init({ windowMs: LOGIN_MINUTES * 60_000 } as Options);
  if ((await store.increment(loginKey(email))).totalHits > LOGIN_MAX)
    throw new HttpError(429, "Muitas tentativas nesta conta. Aguarde 15 minutos ou recupere a senha por e-mail.");
}
export const forgiveLogin = (email: string) => new PgStore("").resetKey(loginKey(email));

export const deleteOldHits = () => pool.query("DELETE FROM rate_limits WHERE reset_at < now()");
