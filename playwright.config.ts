import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 4100);
// Próprio dos testes e separado do DATABASE_URL: o preparo APAGA este banco.
const database = process.env.E2E_DATABASE_URL ?? "postgres://alugatudo:alugatudo@localhost:5433/alugatudo_test";

/** Roda contra o build de produção, com servidor e Postgres reais. */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}`, locale: "pt-BR", timezoneId: "America/Sao_Paulo", trace: "on-first-retry", screenshot: "only-on-failure",
    // Para máquinas que já têm um Chromium instalado (CI, contêiner).
    launchOptions: { executablePath: process.env.E2E_CHROMIUM || undefined } },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "celular", use: devices["Pixel 7"] },
  ],
  webServer: [{
    command: "tsx e2e/preparar.ts && node dist/server.js",
    url: `http://localhost:${PORT}/health`,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: database, PORT: String(PORT), APP_ORIGIN: `http://localhost:${PORT}`,
      NODE_ENV: "production", ALLOW_LOCAL_UPLOADS: "1", AUTH_RATE_LIMIT: "1000", REGISTER_RATE_LIMIT: "1000", API_RATE_LIMIT: "100000",
      // Correio simulado: nenhum e-mail sai de verdade.
      RESEND_API_KEY: "chave-de-teste", MAIL_FROM: "AlugaTudo <teste@alugatudo.test>", RESEND_BASE_URL: `http://localhost:${PORT + 100}`,
      // Os testes nunca podem gravar no bucket real, mesmo com um .env completo.
      R2_ACCESS_KEY_ID: "", R2_SECRET_ACCESS_KEY: "", R2_BUCKET: "", R2_PUBLIC_URL: "", R2_ENDPOINT: "", R2_ACCOUNT_ID: "",
    },
  }, {
    command: "tsx e2e/correio.ts", url: `http://localhost:${PORT + 100}`, reuseExistingServer: false, env: { PORT: String(PORT + 100) },
  }],
});
