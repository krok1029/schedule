import { randomUUID } from "node:crypto";

import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { localCredentials } from "../../support/local-supabase.mjs";

const { url, anonKey, adminKey } = localCredentials();
const admin = createClient(url, adminKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const email = `auth-${randomUUID()}@example.invalid`;
const password = `${randomUUID()}Aa1!`;
let userId = "";
test.beforeAll(async () => {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  expect(error).toBeNull();
  userId = data.user?.id ?? "";
  expect(userId).not.toBe("");
});
test.afterAll(async () => {
  if (userId) {
    expect((await admin.auth.admin.deleteUser(userId)).error).toBeNull();
  }
});

test("public signup is disabled in the running Auth service", async ({ request }) => {
  const settings = await request.get(`${url}auth/v1/settings`, { headers: { apikey: anonKey } });
  expect(settings.ok()).toBe(true);
  expect((await settings.json()).disable_signup).toBe(true);
  const publicClient = createClient(url, anonKey, { auth: { persistSession: false } });
  const signup = await publicClient.auth.signUp({
    email: `blocked-${randomUUID()}@example.invalid`,
    password,
  });
  expect(signup.error?.code).toBe("signup_disabled");
  expect(signup.data.session).toBeNull();
});

test("login, restart, logout, failures and rejected credentials protect the workspace", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "登入", exact: true })).toBeVisible();
  await expect(page.getByText("主題工作區")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /註冊|忘記密碼/ })).toHaveCount(0);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill("incorrect-password");
  await page.getByRole("button", { name: "登入", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Email 或密碼不正確");

  await page.route("**/auth/v1/token**", (route) => route.abort("failed"));
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await page.getByRole("button", { name: "登入", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("無法連線", { timeout: 30_000 });
  await expect(page.getByText("主題工作區")).toHaveCount(0);
  await page.unroute("**/auth/v1/token**");
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await page.getByRole("button", { name: "登入", exact: true }).click();
  await expect(page.getByRole("heading", { name: "主題工作區" })).toBeVisible();

  // Preserve only the public browser's localStorage across an actual browser process restart.
  // State remains in memory and is never written to test artifacts.
  const storageState = await page.context().storageState();
  const browserType = browser.browserType();
  const reopened = await browserType.launch({ channel: "chrome" });
  try {
    const context = await reopened.newContext({ storageState });
    const restored = await context.newPage();
    await restored.goto("http://127.0.0.1:4173/");
    await expect(restored.getByRole("heading", { name: "主題工作區" })).toBeVisible();
    await restored.getByRole("button", { name: "登出", exact: true }).click();
    await expect(restored.getByRole("button", { name: "登入", exact: true })).toBeVisible();
    await restored.reload();
    await expect(restored.getByText("主題工作區")).toHaveCount(0);
    await context.close();
  } finally {
    await reopened.close();
  }

  // A revoked/rejected stored credential must fail closed at the next verification.
  await page.route("**/auth/v1/user", (route) =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ code: "bad_jwt", message: "Invalid JWT" }),
    }),
  );
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("登入已失效");
  await expect(page.getByText("主題工作區")).toHaveCount(0);
});
