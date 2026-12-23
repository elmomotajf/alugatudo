import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["client/src/lib/*.test.ts", "server/**/*.test.ts", "shared/**/*.test.ts"], environment: "node" },
});
