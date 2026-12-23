import { rateLimit, type Options, type Store } from "express-rate-limit";
import { one, pool } from "./db";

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
export const deleteOldHits = () => pool.query("DELETE FROM rate_limits WHERE reset_at < now()");
