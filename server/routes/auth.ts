import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { displayName, newPassword, registerInput } from "../../shared/account";
import { company } from "../../shared/company";
import { formatCnpj, maskCpf } from "../../shared/document";
import { phoneSchema, type SessionUser } from "../../shared/listing";
import { currentUserId, endSession, hashPassword, needsRehash, requireUser, sha, startSession, verifyPassword } from "../auth";
import { background } from "../background";
import { config } from "../config";
import { one, pool, tx } from "../db";
import { HttpError, parse } from "../http";
import { countLogin, forgiveLogin, limit, limitByUser } from "../rate-limit";
import { sendMail } from "../mail";

export const authRouter = Router();
const limiter = limit("auth", 15, config.authLimit, "Muitas tentativas. Aguarde 15 minutos e tente de novo.");
// Separado e por hora: o cadastro avisa quando um CPF já existe, e isso não pode virar consulta em massa.
const registerLimiter = limit("cadastro", 60, config.registerLimit, "Muitos cadastros deste endereço. Tente de novo em uma hora.");
const passwordLimiter = limitByUser("senha", 15, 10, "Muitas tentativas. Aguarde 15 minutos e tente de novo.");

const phone = z.union([z.literal("").transform(() => null), phoneSchema]);
const loginBody = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().min(1, "Informe a senha").max(200) });

async function loadUser(id: string): Promise<SessionUser | undefined> {
  const user = await one<SessionUser>(
    `SELECT u.id, u.name, u.email, u.phone, u.document, u.account_type AS "accountType", u.legal_name AS "legalName", u.is_admin AS admin,
       CASE WHEN u.is_admin THEN (SELECT count(*)::int FROM reports WHERE outcome IS NULL) ELSE 0 END AS "openReports",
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

// Confere os campos antes de contar: errar a digitação não gasta o limite.
authRouter.post("/register", (req, _res, next) => { parse(registerInput, req.body); next(); }, registerLimiter, async (req, res) => {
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
  await countLogin(body.email);
  const user = await one<{ id: string; password_hash: string; suspended_reason: string | null }>("SELECT id, password_hash, suspended_reason FROM users WHERE email = $1", [body.email]);
  const ok = await verifyPassword(body.password, user?.password_hash ?? (await dummyHash));
  if (!user || !ok) throw new HttpError(401, "E-mail ou senha incorretos.");
  if (user.suspended_reason) throw new HttpError(403, `Conta suspensa pela moderação. Motivo: ${user.suspended_reason} Para contestar, escreva para ${company("securityEmail")}.`);
  await forgiveLogin(body.email);
  if (needsRehash(user.password_hash))
    await pool.query("UPDATE users SET password_hash = $2 WHERE id = $1 AND password_hash = $3", [user.id, await hashPassword(body.password), user.password_hash]);
  await startSession(res, user.id);
  res.json({ user: await loadUser(user.id) });
});

async function sendResetLink(email: string) {
  const token = randomBytes(32).toString("base64url");
  // No máximo 3 links válidos por conta: ninguém enche a caixa de entrada de outra pessoa.
  const user = await one<{ user_id: string }>(
    `INSERT INTO password_resets (token_hash, user_id, expires_at) SELECT $1, u.id, now() + interval '1 hour' FROM users u
     WHERE u.email = $2 AND (SELECT count(*) FROM password_resets p WHERE p.user_id = u.id AND p.expires_at > now()) < 3 RETURNING user_id`,
    [sha(token), email]);
  if (!user) return;
  // Depois do # o token não vai para o servidor, então não aparece em log de proxy.
  await sendMail({ to: email, subject: "Crie uma nova senha no AlugaTudo", text: `Olá!

Alguém pediu para trocar a senha desta conta no AlugaTudo. Para criar uma nova, abra o link:

${config.appOrigin}/nova-senha#${token}

Ele vale por 1 hora e só funciona uma vez.

Se não foi você, ignore este e-mail. Sua senha continua a mesma.` });
}

authRouter.post("/forgot", limiter, (req, res) => {
  if (!config.mail && config.production)
    throw new HttpError(503, `A recuperação por e-mail ainda não está ligada. Escreva para ${company("securityEmail")}.`);
  const { email } = parse(z.object({ email: z.string().trim().toLowerCase().pipe(z.email("E-mail inválido").max(200)) }), req.body);
  // Responde antes de procurar a conta: nem o texto nem o tempo revelam se o e-mail existe.
  res.json({ ok: true });
  background("recuperação de senha", sendResetLink(email));
});

authRouter.post("/reset", limiter, async (req, res) => {
  const { token, password } = parse(z.object({ token: z.string().max(100), password: newPassword }), req.body);
  const hash = await hashPassword(password);
  const user = await tx(async db => {
    const reset = await one<{ user_id: string }>("DELETE FROM password_resets WHERE token_hash = $1 AND expires_at > now() RETURNING user_id", [sha(token)], db);
    if (!reset) throw new HttpError(400, "Este link já foi usado ou venceu. Peça outro.");
    await db.query("DELETE FROM password_resets WHERE user_id = $1", [reset.user_id]);
    // Quem estava com a conta aberta em outro aparelho precisa entrar de novo.
    await db.query("DELETE FROM sessions WHERE user_id = $1", [reset.user_id]);
    return one<{ email: string }>("UPDATE users SET password_hash = $2 WHERE id = $1 RETURNING email", [reset.user_id, hash], db);
  });
  await forgiveLogin(user!.email);
  res.json({ ok: true });
  warnPasswordChange(user!.email);
});

function warnPasswordChange(email: string) {
  if (!config.mail && config.production) return;
  background("aviso de senha trocada", sendMail({ to: email, subject: "Sua senha do AlugaTudo foi trocada", text: `Olá!

A senha da sua conta no AlugaTudo acabou de ser trocada, e todos os aparelhos foram desconectados.

Se não foi você, crie outra senha agora em ${config.appOrigin}/recuperar-senha e escreva para ${company("securityEmail")}.` }));
}

// Pede a senha atual: quem pegar o aparelho desbloqueado não consegue tomar a conta.
authRouter.post("/password", passwordLimiter, async (req, res) => {
  const id = await requireUser(req);
  const body = parse(z.object({ current: z.string().min(1, "Informe a senha atual").max(200), password: newPassword }), req.body);
  const user = await one<{ email: string; password_hash: string }>("SELECT email, password_hash FROM users WHERE id = $1", [id]);
  if (!(await verifyPassword(body.current, user!.password_hash)))
    throw new HttpError(400, "Confira os campos destacados.", { current: "Senha atual incorreta" });
  const hash = await hashPassword(body.password);
  await tx(async db => {
    await db.query("UPDATE users SET password_hash = $2 WHERE id = $1", [id, hash]);
    await db.query("DELETE FROM password_resets WHERE user_id = $1", [id]);
    await db.query("DELETE FROM sessions WHERE user_id = $1", [id]);
  });
  await startSession(res, id);
  res.json({ ok: true });
  warnPasswordChange(user!.email);
});

authRouter.post("/logout-all", async (req, res) => {
  const id = await requireUser(req);
  await pool.query("DELETE FROM sessions WHERE user_id = $1", [id]);
  await endSession(req, res);
  res.json({ ok: true });
});

export const deleteExpiredTokens = async () => {
  await pool.query("DELETE FROM password_resets WHERE expires_at < now()");
  await pool.query("DELETE FROM sessions WHERE expires_at < now()");
};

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
