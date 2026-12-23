import type { Request, Response as ExpressResponse } from "express";
import { afterEach, expect, it, vi } from "vitest";

vi.stubEnv("DATABASE_URL", "postgres://nao-usado");
vi.mock("./db", () => ({ rows: async () => [{ id: 1506500, name: "Santa Izabel do Pará", regionId: "pa-91" }, { id: 1501402, name: "Belém", regionId: "pa-91" }] }));
vi.mock("./rate-limit", () => ({ limit: () => (_q: unknown, _s: unknown, next: () => void) => next() }));
const real = globalThis.fetch;
afterEach(() => vi.unstubAllGlobals());

/** Executa a rota de verdade, com os dois serviços externos de CEP simulados. */
async function cep(answers: Record<string, unknown>) {
  const { default: express } = await import("express");
  const { locationsRouter } = await import("./routes/locations");
  const { errorHandler } = await import("./http");
  const app = express().use(locationsRouter).use((e: unknown, q: Request, s: ExpressResponse, n: () => void) => errorHandler(e, q, s, n));
  const server = app.listen(0);
  vi.stubGlobal("fetch", async (url: string) => {
    const hit = Object.entries(answers).find(([host]) => String(url).includes(host));
    return hit ? Response.json(hit[1]) : new Response("", { status: 503 });
  });
  try {
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("sem porta");
    const r = await real(`http://127.0.0.1:${address.port}/cep/68790-000`);
    return { status: r.status, body: await r.json() };
  } finally { server.close(); }
}

it("usa o código do IBGE quando os Correios escrevem o nome de outro jeito", async () => {
  const r = await cep({ brasilapi: { state: "PA", city: "Santa Isabel do Pará", neighborhood: "" }, viacep: { uf: "PA", localidade: "Santa Isabel do Pará", bairro: "Centro", ibge: "1506500" } });
  expect(r.body).toEqual({ city: { id: 1506500, name: "Santa Izabel do Pará", regionId: "pa-91" }, neighborhood: "Centro" });
});
it("ignora acento e caixa, e responde 404 quando os serviços caem", async () => {
  expect((await cep({ brasilapi: { state: "PA", city: "BELEM", neighborhood: null } })).body.city.id).toBe(1501402);
  expect((await cep({})).status).toBe(404);
});
