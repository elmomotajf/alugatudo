import fs from "node:fs";
import path from "node:path";
import express from "express";
import helmet from "helmet";
import { brl, mainPrice } from "../shared/listing";
import { identityAdminRouter, profileRouter, usersRouter } from "./routes/users";
import { accessLog } from "./access-log";
import { config } from "./config";
import { one, pool } from "./db";
import { errorHandler, HttpError } from "./http";
import { floodLimit } from "./rate-limit";
import { authRouter } from "./routes/auth";
import { chatRouter } from "./routes/chat";
import { listingsRouter, meRouter } from "./routes/listings";
import { locationsRouter } from "./routes/locations";
import { adminRouter, reportsRouter } from "./routes/reports";
import { uploadsRouter } from "./routes/uploads";
import { LOCAL_DIR, publicUrl } from "./storage";

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** Título e foto do anúncio no HTML: WhatsApp e buscadores não executam o JavaScript da página. */
async function withPreview(html: string, url: string) {
  const id = Number(/^\/anuncio\/(?:[^/?]*-)?(\d{1,9})(?:[/?]|$)/.exec(url)?.[1]);
  const l = id ? await one<{ title: string; city: string; uf: string; key: string | null; priceHour: number | null; priceDay: number | null; priceWeek: number | null; priceMonth: number | null }>(
    `SELECT l.title, c.name AS city, r.uf, l.price_hour AS "priceHour", l.price_day AS "priceDay", l.price_week AS "priceWeek", l.price_month AS "priceMonth",
       (SELECT key FROM images i WHERE i.listing_id = l.id ORDER BY position LIMIT 1) AS key
     FROM listings l JOIN cities c ON c.id = l.city_id JOIN regions r ON r.id = c.region_id WHERE l.id = $1 AND l.status = 'active'`, [id]) : null;
  if (!l) return html;
  const price = mainPrice(l)!;
  const title = escapeHtml(l.title);
  const description = escapeHtml(`Aluguel por ${brl(price.cents)}/${price.label} em ${l.city}, ${l.uf.toUpperCase()}`);
  const image = l.key && new URL(publicUrl(l.key), config.appOrigin).href;
  // Função no replace: um "$&" no título do anúncio seria interpretado como padrão.
  return html.replace(/<title>.*?<\/title>/s, () => `<title>${title}</title>
    <meta property="og:title" content="${title}"><meta property="og:description" content="${description}">
    ${image ? `<meta property="og:image" content="${escapeHtml(image)}"><meta name="twitter:card" content="summary_large_image">` : ""}`);
}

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
      "img-src": ["'self'", "data:", "blob:", ...(config.r2 ? [new URL(config.r2.publicUrl).origin] : [])],
      "upgrade-insecure-requests": https ? [] : null,
    } },
    strictTransportSecurity: https,
    frameguard: { action: "deny" },
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }));

  app.use((_req, res, next) => { res.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(self), payment=(), usb=()"); next(); });
  app.use(["/api", "/health", "/anuncio"], floodLimit);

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

  if (!config.r2) app.use("/uploads", express.static(LOCAL_DIR, { immutable: true, maxAge: "1y", fallthrough: false }));

  const dist = path.resolve("dist/client");
  if (config.production) {
    const index = fs.readFileSync(path.join(dist, "index.html"), "utf8");
    app.use("/assets", express.static(path.join(dist, "assets"), { immutable: true, maxAge: "1y", fallthrough: false }));
    app.use(express.static(dist, { index: false }));
    app.use(async (req, res) => { res.set("Cache-Control", "no-cache").type("html").send(await withPreview(index, req.originalUrl)); });
  }
  app.use(errorHandler);
  return app;
}
