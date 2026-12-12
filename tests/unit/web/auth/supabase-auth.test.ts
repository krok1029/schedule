import { expect, it } from "vitest";

import { createAuthClient, loginInput } from "../../../../apps/web/src/auth/supabase-auth";
it("should refuse missing configuration, secret keys and non-HTTPS remote endpoints", () => {
  const jwt = (role: string) => `header.${btoa(JSON.stringify({ role }))}.signature`;
  for (const key of [
    undefined,
    "",
    "sb_secret_private",
    jwt("service_role"),
    jwt("authenticated"),
  ]) {
    expect(createAuthClient("http://127.0.0.1:54321", key)).toBeNull();
  }
  expect(createAuthClient("http://example.com", "sb_publishable_test")).toBeNull();
  expect(createAuthClient(undefined, "sb_publishable_test")).toBeNull();
});
it("should validate the login boundary without inventing a password policy", () => {
  expect(loginInput.safeParse({ email: "wrong", password: "x" }).success).toBe(false);
  expect(loginInput.safeParse({ email: "a@example.com", password: "" }).success).toBe(false);
  expect(loginInput.safeParse({ email: "a@example.com", password: "x" }).success).toBe(true);
});
