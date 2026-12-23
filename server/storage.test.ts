import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

/** R2 de mentira: confere que o cliente fala o protocolo S3 com o bucket e as chaves certas. */
const calls: { method?: string; url?: string; type?: string; auth?: string; body: string }[] = [];
const fake = http.createServer((req, res) => {
  let body = "";
  req.on("data", c => (body += c)).on("end", () => {
    calls.push({ method: req.method, url: req.url, type: req.headers["content-type"], auth: req.headers.authorization, body });
    res.setHeader("content-type", "application/xml");
    res.end(req.method === "POST" ? "<DeleteResult/>" : req.method === "GET" ? "foto" : "");
  });
});
beforeAll(async () => {
  await new Promise<void>(ok => fake.listen(0, "127.0.0.1", ok));
  vi.stubEnv("DATABASE_URL", "postgres://nao-usado");
  vi.stubEnv("R2_ENDPOINT", `http://127.0.0.1:${(fake.address() as AddressInfo).port}`);
  vi.stubEnv("R2_ACCESS_KEY_ID", "chave");
  vi.stubEnv("R2_SECRET_ACCESS_KEY", "segredo");
  vi.stubEnv("R2_BUCKET", "fotos");
  vi.stubEnv("R2_PUBLIC_URL", "https://img.exemplo.com/");
});
afterAll(() => { fake.close(); vi.unstubAllEnvs(); });

it("grava, publica e apaga no R2", async () => {
  const { putImage, deleteImages, getImage, publicUrl } = await import("./storage");
  await putImage("anuncios/a.webp", Buffer.from("foto"));
  expect(calls[0]).toMatchObject({ method: "PUT", type: "image/webp", body: "foto" });
  expect(calls[0]!.url).toMatch(/^\/fotos\/anuncios\/a\.webp/);
  expect(calls[0]!.auth).toContain("/auto/s3/aws4_request");
  expect(publicUrl("anuncios/a.webp")).toBe("https://img.exemplo.com/anuncios/a.webp");

  await deleteImages(["anuncios/a.webp", "anuncios/a-mini.webp"]);
  expect(calls[1]!.method).toBe("POST");
  expect(calls[1]!.body).toContain("<Key>anuncios/a-mini.webp</Key>");
  expect(calls[1]!.body).toContain("<Key>anuncios/a-mini.avif</Key>");

  // A fila lê o original e grava a cópia com o tipo certo.
  expect((await getImage("anuncios/a.webp")).toString()).toBe("foto");
  await putImage("anuncios/a.avif", Buffer.from("x"));
  expect(calls.at(-1)).toMatchObject({ method: "PUT", type: "image/avif" });
});

it("com o endereço privado do R2, o site entrega as fotos", async () => {
  vi.resetModules();
  vi.stubEnv("R2_PUBLIC_URL", "https://conta.r2.cloudflarestorage.com/");
  const { publicUrl } = await import("./storage");
  const { createApp } = await import("./app");
  const id = "07f035a9-de69-414c-9b3d-a441715f6579";
  expect(publicUrl(`anuncios/${id}.avif`)).toBe(`/fotos/anuncios/${id}.avif`);
  const server = createApp().listen(0);
  try {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/fotos/anuncios`;
    const ok = await fetch(`${base}/${id}-mini.avif`);
    expect([ok.status, ok.headers.get("content-type"), await ok.text()]).toEqual([200, "image/avif", "foto"]);
    expect(ok.headers.get("cache-control")).toContain("s-maxage");
    expect((await fetch(`${base}/outra-coisa.txt`)).status).toBe(404);
  } finally { server.close(); }
});
