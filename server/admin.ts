import { one, pool } from "./db";

/** `pnpm admin pessoa@email.com` dá acesso à moderação; com `--remover`, tira. */
const [email, flag] = process.argv.slice(2);
if (!email || (flag && flag !== "--remover")) throw new Error("Uso: pnpm admin pessoa@email.com [--remover]");
const user = await one<{ name: string }>("UPDATE users SET is_admin = $2 WHERE email = $1 RETURNING name", [email.trim().toLowerCase(), !flag]);
await pool.end();
if (!user) throw new Error("Nenhuma conta com este e-mail. Crie a conta no site primeiro.");
console.log(flag ? `${user.name} não modera mais.` : `${user.name} agora modera. O painel fica em /moderacao.`);
