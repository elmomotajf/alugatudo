import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const api = `http://localhost:${process.env.PORT ?? 4000}`;

// A página inicial sai direto da Vercel, sem passar pelo servidor, e o WhatsApp só aceita imagem com endereço completo.
const { APP_ORIGIN, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
const origin = (APP_ORIGIN || (VERCEL_PROJECT_PRODUCTION_URL ? `https://${VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:5173")).replace(/\/$/, "");

export default defineConfig({
  root: "client",
  plugins: [react(), tailwindcss(), { name: "origem", transformIndexHtml: html => html.replaceAll("%ORIGEM%", origin) }],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client/src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  build: { outDir: "../dist/client", emptyOutDir: true },
  // changeOrigin desligado: o servidor compara Origin com Host para barrar CSRF.
  server: { port: 5173, proxy: { "/api": api, "/uploads": api } },
});
