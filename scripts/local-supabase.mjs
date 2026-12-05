import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

export function localCredentials() {
  const lines = execFileSync("pnpm", ["exec", "supabase", "status", "-o", "env"], {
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
  assert.ok(["localhost", "127.0.0.1", "::1"].includes(url.hostname), "僅允許本機 Supabase");
  assert.ok(values.ANON_KEY && values.SERVICE_ROLE_KEY, "本機金鑰不完整");
  return { url: url.href, anonKey: values.ANON_KEY, adminKey: values.SERVICE_ROLE_KEY };
}

export function client(url, key) {
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

export function result(data, error, label) {
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}
