import "dotenv/config";

const env = process.env;
const production = env.NODE_ENV === "production";

if (!env.DATABASE_URL) throw new Error("DATABASE_URL não definida. Copie .env.example para .env.");

const r2Vars = ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET", "R2_PUBLIC_URL"] as const;
const hasR2 = r2Vars.every(k => env[k]) && Boolean(env.R2_ENDPOINT || env.R2_ACCOUNT_ID);
if (!hasR2 && r2Vars.some(k => env[k])) throw new Error("Configuração do R2 incompleta. Confira as variáveis R2_* no .env.");
// Em produção o disco costuma ser efêmero: gravar fotos nele perderia tudo no próximo deploy.
if (!hasR2 && production && env.ALLOW_LOCAL_UPLOADS !== "1") throw new Error("Configure o Cloudflare R2 (R2_*) para rodar em produção.");

const hasMail = Boolean(env.RESEND_API_KEY && env.MAIL_FROM);
if (!hasMail && (env.RESEND_API_KEY || env.MAIL_FROM)) throw new Error("Defina RESEND_API_KEY e MAIL_FROM juntas.");
// Sem e-mail ninguém recupera a senha, e o link apareceria no log do servidor.
if (!hasMail && production) throw new Error("Configure o envio de e-mail (RESEND_API_KEY e MAIL_FROM) para rodar em produção.");

export const config = {
  production,
  databaseUrl: env.DATABASE_URL,
  port: Number(env.PORT ?? 4000),
  appOrigin: (env.APP_ORIGIN ?? "http://localhost:5173").replace(/\/$/, ""),
  trustProxy: Number(env.TRUST_PROXY ?? 0),
  clientPortHeader: env.CLIENT_PORT_HEADER || null,
  authLimit: Number(env.AUTH_RATE_LIMIT ?? 20),
  mail: hasMail ? { apiKey: env.RESEND_API_KEY!, from: env.MAIL_FROM!, baseUrl: env.RESEND_BASE_URL || "https://api.resend.com" } : null,
  r2: hasR2 ? {
    endpoint: env.R2_ENDPOINT || `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    accessKeyId: env.R2_ACCESS_KEY_ID!,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
    bucket: env.R2_BUCKET!,
    publicUrl: env.R2_PUBLIC_URL!.replace(/\/$/, ""),
  } : null,
};
