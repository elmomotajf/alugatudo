import fs from "node:fs";
import path from "node:path";
import express from "express";
import helmet from "helmet";
import { identityAdminRouter, profileRouter, usersRouter } from "./routes/users";
import { accessLog } from "./access-log";
import { config } from "./config";
import { pool } from "./db";
import { errorHandler, HttpError } from "./http";
import { floodLimit } from "./rate-limit";
import { authRouter } from "./routes/auth";
import { chatRouter } from "./routes/chat";
import { listingsRouter, meRouter } from "./routes/listings";
import { locationsRouter } from "./routes/locations";
import { adminRouter, reportsRouter } from "./routes/reports";
import { uploadsRouter } from "./routes/uploads";
import { robots, sendPage, shareImage, sitemap } from "./seo";
import { LOCAL_DIR, sendImage } from "./storage";

export function createApp() {
  const app = express();
  app.set("trust proxy", config.trustProxy);
  app.disable("x-powered-by");
  const https = config.appOrigin.startsWith("https://");
  app.use(helmet({
    // O HTML da página inicial sai direto da Vercel: mudou aqui, mude também no vercel.json.
    contentSecurityPolicy: { directives: {
      "base-uri": ["'none'"],
      "connect-src": ["'self'"],
      "font-src": ["'self'", "data:"],
      "frame-ancestors": ["'none'"],
      "style-src": ["'self'"],
      "img-src": ["'self'", "data:", "blob:", ...(config.r2?.publicUrl ? [new URL(config.r2.publicUrl).origin] : [])],
      "upgrade-insecure-requests": https ? [] : null,
    } },
    strictTransportSecurity: https,
    frameguard: { action: "deny" },
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }));

  app.use((_req, res, next) => { res.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(self), payment=(), usb=()"); next(); });
  app.use(["/api", "/health", "/anuncio", "/buscar", "/compartilhar", "/sitemap.xml"], floodLimit);

  app.get("/health", async (_req, res) => { await pool.query("SELECT 1"); res.json({ ok: true }); });

  app.use("/api", accessLog);
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    const { origin, host } = req.headers, site = req.get("Sec-Fetch-Site");
    // Sem Origin, o navegador ainda conta em Sec-Fetch-Site se o pedido partiu de outro site.
    const foreign = origin ? origin !== config.appOrigin && URL.parse(origin)?.host !== host : site === "cross-site" || site === "same-site";
    if (!["GET", "HEAD"].includes(req.method) && foreign)
      throw new HttpError(403, "Origem não permitida.");
    next();
  });
  app.get("/api/status", (_req, res) => { res.json({ photos: config.photos }); });
  app.use("/api/uploads", uploadsRouter);
  app.use(express.json({ limit: "100kb" }));
  app.use("/api/auth", authRouter);
  app.use("/api/locations", locationsRouter);
  app.use("/api/listings", listingsRouter);
  app.use("/api/me", meRouter);
  app.use("/api/reports", reportsRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/profile", profileRouter);
  app.use("/api/admin/identities", identityAdminRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/conversations", chatRouter);
  app.use("/api", () => { throw new HttpError(404, "Rota não encontrada."); });

  app.get("/robots.txt", robots);
  app.get("/sitemap.xml", sitemap);
  app.get("/compartilhar/:id.jpg", shareImage);

  if (config.r2 && !config.r2.publicUrl) app.get("/fotos/anuncios/:file", sendImage);
  if (!config.r2) app.use("/uploads", express.static(LOCAL_DIR, { immutable: true, maxAge: "1y", fallthrough: false }));

  const dist = path.resolve("dist/client");
  if (config.production) {
    const index = fs.readFileSync(path.join(dist, "index.html"), "utf8");
    app.use("/assets", express.static(path.join(dist, "assets"), { immutable: true, maxAge: "1y", fallthrough: false }));
    app.use(express.static(dist, { index: false }));
    app.use((req, res) => sendPage(index, req, res));
  }
  app.use(errorHandler);
  return app;
}
