import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: "server-only", replacement: here("./tests/unit/empty.ts") },
      { find: /^@\//, replacement: here("./") },
    ],
  },
  test: { include: ["tests/unit/**/*.test.ts"], testTimeout: 20_000, hookTimeout: 60_000 },
});
