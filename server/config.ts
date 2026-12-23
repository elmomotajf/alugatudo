import "dotenv/config";

const env = process.env;
const vercel = Boolean(env.VERCEL);
const production = env.NODE_ENV === "production" || vercel;

const r2Vars = ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET", "R2_PUBLIC_URL"] as const;
const mailVars = ["RESEND_API_KEY", "MAIL_FROM"] as const;
const r2Missing: string[] = [...r2Vars.filter(k => !env[k]), ...(env.R2_ENDPOINT || env.R2_ACCOUNT_ID ? [] : ["R2_ACCOUNT_ID"])];
const mailMissing = mailVars.filter(k => !env[k]);
const hasR2 = !r2Missing.length, hasMail = !mailMissing.length;

// Tudo o que falta de uma vez, para não descobrir uma variável por publicação.
// Em produção, foto em disco se perde no próximo deploy, e sem e-mail ninguém recupera a senha.
const missing = [
  ...(env.DATABASE_URL ? [] : ["DATABASE_URL"]),
  ...(!hasR2 && (r2Vars.some(k => env[k]) || (production && env.ALLOW_LOCAL_UPLOADS !== "1")) ? r2Missing : []),
  ...(!hasMail && (production || mailVars.some(k => env[k])) ? mailMissing : []),
];
if (missing.length) throw new Error(`Faltam variáveis de ambiente: ${missing.join(", ")}. Explicação de cada uma em .env.example.`);

export const config = {
  production,
  vercel,
  databaseUrl: env.DATABASE_URL!,
  port: Number(env.PORT ?? 4000),
  appOrigin: (env.APP_ORIGIN || (vercel ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:5173")).replace(/\/$/, ""),
  trustProxy: Number(env.TRUST_PROXY || (vercel ? 1 : 0)),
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
