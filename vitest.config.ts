import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["scripts/**/*.test.mjs", "packages/**/*.test.ts", "apps/web/src/**/*.test.ts"],
    environment: "node",
  },
});
