import "dotenv/config";

// Colar no painel costuma trazer aspas e espaços junto.
const env = Object.fromEntries(Object.entries(process.env).map(([k, v]) => [k, v?.trim().replace(/^(["'])(.*)\1$/, "$2")])) as NodeJS.ProcessEnv;
const vercel = Boolean(env.VERCEL);
const production = env.NODE_ENV === "production" || vercel;

const r2Vars = ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"] as const;
const mailVars = ["RESEND_API_KEY", "MAIL_FROM"] as const;
const r2Missing: string[] = [...r2Vars.filter(k => !env[k]), ...(env.R2_ENDPOINT || env.R2_ACCOUNT_ID ? [] : ["R2_ACCOUNT_ID"])];
const mailMissing = mailVars.filter(k => !env[k]);
const hasR2 = !r2Missing.length, hasMail = !mailMissing.length;

if (!env.DATABASE_URL) throw new Error("Falta a variável de ambiente DATABASE_URL. Explicação em .env.example.");
// Sem R2 ou e-mail o site funciona, só com essas partes desligadas e avisadas na tela.
if (production || r2Vars.some(k => env[k])) if (!hasR2) console.warn(`AVISO: sem o Cloudflare R2. Faltam: ${r2Missing.join(", ")}.`);
if (production || mailVars.some(k => env[k])) if (!hasMail) console.warn(`AVISO: sem envio de e-mail, ninguém recupera a senha. Faltam: ${mailMissing.join(", ")}.`);
/** O endereço `r2.cloudflarestorage.com` exige chave e recusa visitantes: com ele, ou sem nenhum, o próprio site entrega as fotos. */
const r2Url = env.R2_PUBLIC_URL?.replace(/\/+$/, "") ?? "";
const publicUrl = !r2Url || /\.r2\.cloudflarestorage\.com(?=[:/]|$)/i.test(r2Url) ? null : /^https?:/.test(r2Url) ? r2Url : `https://${r2Url}`;

export const config = {
  production,
  vercel,
  databaseUrl: env.DATABASE_URL!,
  port: Number(env.PORT ?? 4000),
  appOrigin: (env.APP_ORIGIN || (vercel ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:5173")).replace(/\/$/, ""),
  trustProxy: Number(env.TRUST_PROXY || (vercel ? 1 : 0)),
  clientPortHeader: env.CLIENT_PORT_HEADER || null,
  authLimit: Number(env.AUTH_RATE_LIMIT ?? 20),
  /** Cadastros por hora e IP. */
  registerLimit: Number(env.REGISTER_RATE_LIMIT ?? 3),
  /** Pedidos por minuto e IP. Folgado: operadoras de celular põem muita gente no mesmo IP. */
  apiLimit: Number(env.API_RATE_LIMIT ?? 300),
  mail: hasMail ? { apiKey: env.RESEND_API_KEY!, from: env.MAIL_FROM!, baseUrl: env.RESEND_BASE_URL || "https://api.resend.com" } : null,
  /** Em produção o disco se perde a cada publicação: sem R2, não se aceita foto. */
  photos: hasR2 || !production || env.ALLOW_LOCAL_UPLOADS === "1",
  r2: hasR2 ? {
    endpoint: env.R2_ENDPOINT || `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    accessKeyId: env.R2_ACCESS_KEY_ID!,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
    bucket: env.R2_BUCKET!,
    publicUrl,
  } : null,
};
