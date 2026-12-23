import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { config } from "./config";
import { one, pool } from "./db";
import { HttpError } from "./http";

const COOKIE = "sid";
const DAYS = 30;
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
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
  const s = await one<{ user_id: string }>(
    `SELECT s.user_id FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.suspended_reason IS NULL`, [sha(token)]);
  if (s && req.res) req.res.locals.userId = s.user_id;
  return s?.user_id ?? null;
}
export const isAdmin = async (id: string | null) => Boolean(id && (await one("SELECT 1 FROM users WHERE id = $1 AND is_admin", [id])));
export async function requireAdmin(req: Request): Promise<string> {
  const id = await requireUser(req);
  if (!(await isAdmin(id))) throw new HttpError(403, "Área restrita à moderação.");
  return id;
}
/** Para publicar, conversar e ver telefone. Sem envio de e-mail configurado, não há como exigir. */
export async function requireVerified(req: Request): Promise<string> {
  const id = await requireUser(req);
  if (config.mail && !(await one("SELECT 1 FROM users WHERE id = $1 AND email_verified_at IS NOT NULL", [id])))
    throw new HttpError(403, "Confirme seu e-mail para continuar. O link está na sua caixa de entrada, e você pode pedir outro em Conta.");
  return id;
}
export async function requireUser(req: Request): Promise<string> {
  const id = await currentUserId(req);
  if (!id) throw new HttpError(401, "Entre na sua conta para continuar.");
  return id;
}
