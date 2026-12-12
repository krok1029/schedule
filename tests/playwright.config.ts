import { fileURLToPath } from "node:url";

import { defineConfig } from "@playwright/test";

import { localCredentials } from "./support/local-supabase.mjs";

const { url, anonKey } = localCredentials();
export default defineConfig({
  testDir: "./e2e/web",
  testMatch: "**/*.e2e-spec.ts",
  workers: 1,
  retries: 0,
  timeout: 60_000,
  outputDir: "../.temp/playwright",
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:4173", channel: "chrome", trace: "off" },
  webServer: {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    command: "pnpm --filter @schedule/web dev --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
    env: { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: anonKey },
  },
});
