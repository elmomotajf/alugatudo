import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { config } from "./config";
import { one, pool } from "./db";
import { HttpError } from "./http";

const COOKIE = "sid";
const DAYS = 30;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const derive = (password: string, salt: Buffer) => new Promise<Buffer>((ok, fail) =>
  scrypt(password.normalize("NFKC"), salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? fail(e) : ok(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt)).toString("hex")}`;
}
export async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":").map(p => Buffer.from(p, "hex"));
  return timingSafeEqual(await derive(password, salt!), hash!);
}

const cookieOptions = {
  httpOnly: true, sameSite: "lax", path: "/", secure: config.appOrigin.startsWith("https://"),
} as const;

function readToken(req: Request) {
  const match = /(?:^|;\s*)sid=([A-Za-z0-9_-]+)/.exec(req.headers.cookie ?? "");
  return match?.[1];
}

/** O banco guarda só o hash do token: um vazamento da tabela não dá acesso às contas. */
export async function startSession(res: Response, userId: string) {
  const token = randomBytes(32).toString("base64url");
  await pool.query(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))",
    [sha(token), userId, DAYS]);
  res.locals.userId = userId; // para o registro de acesso
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: DAYS * 86_400_000 });
}
export async function endSession(req: Request, res: Response) {
  const token = readToken(req);
  if (token) res.locals.userId = (await one<{ user_id: string }>("DELETE FROM sessions WHERE token_hash = $1 RETURNING user_id", [sha(token)]))?.user_id;
  res.clearCookie(COOKIE, cookieOptions);
}

export async function currentUserId(req: Request): Promise<string | null> {
  const token = readToken(req);
  if (!token) return null;
  const s = await one<{ user_id: string }>("SELECT user_id FROM sessions WHERE token_hash = $1 AND expires_at > now()", [sha(token)]);
  if (s && req.res) req.res.locals.userId = s.user_id;
  return s?.user_id ?? null;
}
export async function requireUser(req: Request): Promise<string> {
  const id = await currentUserId(req);
  if (!id) throw new HttpError(401, "Entre na sua conta para continuar.");
  return id;
}
