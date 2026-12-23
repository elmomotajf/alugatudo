import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { displayName, registerInput } from "../../shared/account";
import { formatCnpj, maskCpf } from "../../shared/document";
import { phoneSchema, type SessionUser } from "../../shared/listing";
import { currentUserId, endSession, hashPassword, requireUser, startSession, verifyPassword } from "../auth";
import { config } from "../config";
import { one, pool } from "../db";
import { HttpError, parse } from "../http";

export const authRouter = Router();
const limiter = rateLimit({
  windowMs: 15 * 60_000, limit: config.authLimit, standardHeaders: true, legacyHeaders: false,
  message: { error: { message: "Muitas tentativas. Aguarde 15 minutos e tente de novo." } },
});

const phone = z.union([z.literal("").transform(() => null), phoneSchema]);
const loginBody = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().min(1, "Informe a senha").max(200) });

async function loadUser(id: string): Promise<SessionUser | undefined> {
  const user = await one<SessionUser>(
    `SELECT u.id, u.name, u.email, u.phone, u.document, u.account_type AS "accountType", u.legal_name AS "legalName",
       (SELECT count(*)::int FROM messages m JOIN conversations c ON c.id = m.conversation_id
        WHERE (c.owner_id = u.id OR c.renter_id = u.id) AND m.sender_id <> u.id AND m.read_at IS NULL) AS unread
     FROM users u WHERE u.id = $1`, [id]);
  if (user?.document) user.document = user.accountType === "pj" ? formatCnpj(user.document) : maskCpf(user.document);
  return user;
}

authRouter.get("/me", async (req, res) => {
  const id = await currentUserId(req);
  res.json({ user: id ? await loadUser(id) : null });
});

authRouter.post("/register", limiter, async (req, res) => {
  const body = parse(registerInput, req.body);
  const [name, legalName] = body.accountType === "pj" ? [body.tradeName || body.legalName, body.legalName] : [body.name, null];
  const user = await one<{ id: string }>(
    `INSERT INTO users (account_type, name, legal_name, document, email, password_hash) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT DO NOTHING RETURNING id`,
    [body.accountType, name, legalName, body.document, body.email, await hashPassword(body.password)]);
  if (!user) {
    const sameEmail = await one("SELECT 1 FROM users WHERE email = $1", [body.email]);
    if (sameEmail) throw new HttpError(409, "Já existe uma conta com este e-mail.", { email: "E-mail já cadastrado" });
    const label = body.accountType === "pj" ? "CNPJ" : "CPF";
    throw new HttpError(409, `Já existe uma conta com este ${label}.`, { document: `${label} já cadastrado` });
  }
  await startSession(res, user.id);
  res.status(201).json({ user: await loadUser(user.id) });
});

// Mesmo trabalho e mesma resposta quando o e-mail não existe, para não revelar quem tem conta.
const dummyHash = hashPassword("conta-inexistente");
authRouter.post("/login", limiter, async (req, res) => {
  const body = parse(loginBody, req.body);
  const user = await one<{ id: string; password_hash: string }>("SELECT id, password_hash FROM users WHERE email = $1", [body.email]);
  const ok = await verifyPassword(body.password, user?.password_hash ?? (await dummyHash));
  if (!user || !ok) throw new HttpError(401, "E-mail ou senha incorretos.");
  await startSession(res, user.id);
  res.json({ user: await loadUser(user.id) });
});

authRouter.post("/logout", async (req, res) => {
  await endSession(req, res);
  res.json({ ok: true });
});

authRouter.patch("/me", async (req, res) => {
  const id = await requireUser(req);
  const body = parse(z.object({ name: displayName, phone }), req.body);
  await pool.query("UPDATE users SET name = $2, phone = $3 WHERE id = $1", [id, body.name, body.phone]);
  res.json({ user: await loadUser(id) });
});
