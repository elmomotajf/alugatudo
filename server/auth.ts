import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { config } from "./config";
import { one, pool } from "./db";
import { HttpError } from "./http";

const secure = config.appOrigin.startsWith("https://");
/** Com __Host-, o navegador só aceita o cookie por HTTPS e deste endereço exato: um subdomínio não consegue plantar uma sessão. */
const COOKIE = secure ? "__Host-sid" : "sid";
const DAYS = 30;
/** Aparelhos conectados ao mesmo tempo. Ao passar disso, sai o que entrou há mais tempo. */
const MAX_SESSIONS = 4;
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const derive = (password: string, salt: Buffer, p: number) => new Promise<Buffer>((ok, fail) =>
  scrypt(password.normalize("NFKC"), salt, 64, { N: 32768, r: 8, p, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? fail(e) : ok(k))));
/** Custo recomendado pela OWASP para N = 2^15. Fica gravado no hash, para poder subir de novo sem invalidar senhas. */
const COST = 3;

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt, COST)).toString("hex")}:${COST}`;
}
export async function verifyPassword(password: string, stored: string) {
  const [salt, hash, cost] = stored.split(":");
  return timingSafeEqual(await derive(password, Buffer.from(salt!, "hex"), Number(cost ?? 1)), Buffer.from(hash!, "hex"));
}
/** Senha gravada com um custo antigo: refaz no próximo login, quando a senha está à mão. */
export const needsRehash = (stored: string) => stored.split(":")[2] !== String(COST);

const cookieOptions = {
  httpOnly: true, sameSite: "lax", path: "/", secure,
} as const;

function readToken(req: Request) {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === COOKIE && /^[A-Za-z0-9_-]+$/.test(value ?? "")) return value;
  }
}

/** O banco guarda só o hash do token: um vazamento da tabela não dá acesso às contas. */
export async function startSession(res: Response, userId: string) {
  const token = randomBytes(32).toString("base64url");
  await pool.query(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))",
    [sha(token), userId, DAYS]);
  await pool.query(
    `DELETE FROM sessions WHERE token_hash IN
       (SELECT token_hash FROM sessions WHERE user_id = $1 AND token_hash <> $2 ORDER BY expires_at DESC OFFSET $3)`,
    [userId, sha(token), MAX_SESSIONS - 1]);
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
