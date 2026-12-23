import { randomBytes, scryptSync } from "node:crypto";
import { beforeAll, expect, it, vi } from "vitest";

let auth: typeof import("./auth");
beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "postgres://nao-usado");
  auth = await import("./auth");
});

it("confere a senha e pede para refazer só o hash antigo", async () => {
  const novo = await auth.hashPassword("correio azul 42");
  expect(await auth.verifyPassword("correio azul 42", novo)).toBe(true);
  expect(await auth.verifyPassword("correio azul 43", novo)).toBe(false);
  expect(auth.needsRehash(novo)).toBe(false);

  const salt = randomBytes(16);
  const antigo = `${salt.toString("hex")}:${scryptSync("senha antiga", salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString("hex")}`;
  expect(await auth.verifyPassword("senha antiga", antigo)).toBe(true);
  expect(auth.needsRehash(antigo)).toBe(true);
});
