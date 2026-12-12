import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

// Server-side verification only. Never import into the web application.
export function localCredentials() {
  const lines = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "env"], {
    cwd: fileURLToPath(new URL("../../", import.meta.url)),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const values = Object.fromEntries(
    lines.split("\n").flatMap((line) => {
      const match = /^([A-Z_]+)=(.*)$/.exec(line.trim());
      return match ? [[match[1], match[2].replace(/^"|"$/g, "")]] : [];
    }),
  );
  const url = new URL(values.API_URL);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname), "僅允許本機 Supabase");
  assert.ok(values.ANON_KEY && values.SERVICE_ROLE_KEY, "本機金鑰不完整");
  return { url: url.href, anonKey: values.ANON_KEY, adminKey: values.SERVICE_ROLE_KEY };
}
