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

  await expect(page.getByText("尚無主題")).toBeVisible();
  await page.getByRole("button", { name: "建立第一個主題" }).click();
  await expect(page.getByLabel("主題名稱")).toBeFocused();
  await page.getByRole("button", { name: "取消" }).click();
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

test("topic list isolates accounts and retries a failed read", async ({ page }) => {
  const second = await admin.auth.admin.createUser({
    email: "other-" + email,
    password,
    email_confirm: true,
  });
  const other = second.data.user;
  if (!other) {
    throw new Error("Missing second test user");
  }
  try {
    const seed = await admin.from("topics").insert([
      { owner_id: userId, name: "閱讀" },
      { owner_id: other.id, name: "私人主題" },
    ]);
    expect(seed.error).toBeNull();
    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    expect((await client.from("topics").select()).error).not.toBeNull();
    expect((await client.auth.signInWithPassword({ email, password })).error).toBeNull();
    const lookup = await client.rpc("existing_topic_id", { candidate: "私人主題" });
    expect(lookup.error).toBeNull();
    expect(lookup.data).toBeNull();
    const foreign = await admin.from("topics").select("id").eq("owner_id", other.id).single();
    expect(foreign.error).toBeNull();
    const denied = await client.functions.invoke("rename-topic", {
      body: { ownerId: userId, topicId: foreign.data?.id, name: "越權" },
    });
    expect(denied.error?.context.status).toBe(404);
    expect((await client.from("topics").select("name")).data).toEqual([{ name: "閱讀" }]);
    expect(
      (await client.from("topics").insert({ owner_id: other.id, name: "偽造" })).error,
    ).not.toBeNull();
    await page.goto("http://127.0.0.1:4173/");
    async function login(address: string) {
      await page.getByLabel("Email").fill(address);
      await page.getByLabel("密碼", { exact: true }).fill(password);
      await page.getByRole("button", { name: "登入", exact: true }).click();
    }
    await page.route("**/rest/v1/topics**", (route) =>
      route.fulfill({ status: 403, json: { message: "Read denied" } }),
    );
    await login(email);
    await expect(page.getByText("無法載入主題")).toBeVisible();
    await expect(page.getByText("尚無主題")).toHaveCount(0);
    await page.unroute("**/rest/v1/topics**");
    await page.getByRole("button", { name: "重試" }).click();
    await expect(page.getByRole("listitem")).toHaveText(["閱讀"]);
    await page.reload();
    await expect(page.getByRole("listitem")).toHaveText(["閱讀"]);
    await page.getByRole("button", { name: "登出" }).click();
    await login("other-" + email);
    await expect(page.getByRole("listitem")).toHaveText(["私人主題"]);
  } finally {
    expect((await admin.auth.admin.deleteUser(other.id)).error).toBeNull();
  }
});

test("create a topic, recover from errors and reject concurrent duplicates", async ({ page }) => {
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const create = (name: string, ownerId = userId) =>
    client.functions.invoke("create-topic", { body: { name, ownerId } });
  expect((await create("匿名")).error).toBeTruthy();
  expect((await client.auth.signInWithPassword({ email, password })).error).toBeNull();
  for (const invalid of [" ", "a\nb", "a".repeat(101)]) {
    expect((await create(invalid)).error).toBeTruthy();
  }
  expect((await create("偽造", randomUUID())).error).toBeTruthy();
  const results = await Promise.all([create(" ABC "), create("ａｂｃ")]);
  expect(results.map((r) => r.error)).toEqual([null, null]);
  expect(results.filter((r) => r.data.problem === "duplicate")).toHaveLength(1);
  expect((await client.from("topics").select().in("name", ["ABC", "ａｂｃ"])).data).toHaveLength(1);
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await page.getByRole("button", { name: "登入", exact: true }).click();
  const open = page.getByRole("button", { name: "新增主題" });
  await open.click();
  const input = page.getByLabel("主題名稱");
  await expect(input).toBeFocused();
  await input.fill("abc");
  await input.press("Enter");
  await expect(page.getByText(/已有同名/)).toBeVisible();
  await input.fill("a\nb");
  await expect(page.getByText("名稱不能換行")).toBeVisible();
  await input.press("Escape");
  await open.click();
  await expect(input).toHaveValue("");
  const name = "👨‍👩‍👧‍👦" + "字".repeat(99);
  await input.fill(name + "字");
  await input.press("Enter");
  await expect(page.getByText("名稱最多 100 字")).toBeVisible();
  await input.fill(" " + name + " ");
  await expect(page.getByText("100 / 100", { exact: true })).toBeVisible();
  await page.route("**/functions/v1/create-topic", (route) => route.fulfill({ status: 503 }));
  await input.press("Enter");
  await expect(page.getByText(/無法建立主題/)).toBeVisible();
  await expect(input).toHaveValue(" " + name + " ");
  await page.unroute("**/functions/v1/create-topic");
  await page.getByRole("button", { name: "建立", exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("listitem").last()).toHaveText(name);
});

test("switch topics without stale responses, retry only the selected topic", async ({ page }) => {
  const { data, error } = await admin
    .from("topics")
    .insert(["慢速", "目前", "重試目標"].map((name) => ({ owner_id: userId, name })))
    .select("id,name");
  expect(error).toBeNull();
  const slow = data?.find((row) => row.name === "慢速")?.id;
  const failing = data?.find((row) => row.name === "重試目標")?.id;
  expect(slow).toBeTruthy();
  expect(failing).toBeTruthy();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let reads = 0;
  let fail = true;
  await page.route("**/rest/v1/topics**", async (route) => {
    const id = new URL(route.request().url()).searchParams.get("id");
    if (id) {
      reads++;
      if (id === "eq." + slow) {
        await gate;
      }
      if (id === "eq." + failing && fail) {
        await route.fulfill({ status: 403, json: { message: "denied" } });
        return;
      }
    }
    await route.continue();
  });
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("登入").click();
  await button("慢速").click();
  await expect(page.getByRole("status")).toHaveText("正在載入主題內容…");
  await expect.poll(() => reads).toBe(1);
  const current = page
    .getByRole("complementary")
    .getByRole("button", { name: "目前", exact: true });
  const finished = page.waitForResponse((r) => r.url().includes("id=eq." + slow));
  await current.click();
  const heading = page.getByRole("heading", { name: "目前", exact: true });
  await expect(heading).toBeVisible();
  release();
  await finished;
  await current.click();
  await expect(current).toHaveAttribute("aria-current", "true");
  await expect(heading).toBeVisible();
  await button("重試目標").click();
  await expect(page.getByRole("alert")).toContainText("重試目標");
  await expect(heading).toHaveCount(0);
  expect(reads).toBe(3);
  fail = false;
  await button("重試").click();
  await expect(page.getByRole("heading", { name: "重試目標" })).toBeVisible();
  expect(reads).toBe(4);
});

test("background saves isolate drafts and retry only the failed topic", async ({ page }) => {
  const names = ["背景甲", "前景乙"];
  const { data, error } = await admin
    .from("topics")
    .insert(names.map((name) => ({ owner_id: userId, name })))
    .select("id,name");
  expect(error).toBeNull();
  const [a, b] = names.map((name) => data?.find((topic) => topic.name === name)?.id);
  const writes: string[] = [];
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/rpc/save_topic_note**", async (route) => {
    const id = route.request().postDataJSON().p_topic_id;
    writes.push(id);
    if (id === a && writes.filter((value) => value === a).length === 1) {
      await delayed;
      await route.fulfill({ status: 403, json: { message: "denied" } });
      return;
    }
    await route.continue();
  });
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await page.getByRole("button", { name: "登入", exact: true }).click();
  const open = (name: string) =>
    page.getByRole("complementary").getByRole("button", { name, exact: true }).click();
  const editor = page.getByRole("textbox", { name: "主題筆記" });
  await open("背景甲");
  await editor.click();
  await page.keyboard.insertText("甲草稿");
  await open("前景乙");
  await expect(editor).toHaveText("");
  await expect.poll(() => writes).toEqual([a]);
  await editor.click();
  await page.keyboard.insertText("乙獨立");
  await open("背景甲");
  await expect(editor).toHaveText("甲草稿");
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("甲新版");
  await open("前景乙");
  await expect(editor).toHaveText("乙獨立");
  const visibleNote = page.getByRole("region", { name: "筆記" });
  await expect(visibleNote.getByText("已儲存", { exact: true })).toBeVisible();
  release();
  const warning = page.getByRole("alert");
  await expect(warning).toContainText("「背景甲」筆記儲存失敗");
  await expect(editor).toHaveText("乙獨立");
  await expect(visibleNote.getByText("已儲存", { exact: true })).toBeVisible();
  const retried = page.waitForResponse(
    (response) =>
      response.url().includes("/rpc/save_topic_note") &&
      response.ok() &&
      response.request().method() === "POST",
  );
  await warning.getByRole("button", { name: "重試儲存「背景甲」" }).click();
  await retried;
  await expect(warning).toHaveCount(0);
  await expect(editor).toHaveText("乙獨立");
  expect(writes).toEqual([a, b, a]);
  await page.reload();
  await open("背景甲");
  await expect(editor).toHaveText("甲新版");
  await open("前景乙");
  await expect(editor).toHaveText("乙獨立");
});

test("autosave debounces edits, serializes delayed saves and retries the latest draft", async ({
  page,
}) => {
  const name = "自動儲存測試";
  expect((await admin.from("topics").insert({ owner_id: userId, name })).error).toBeNull();
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await page.getByRole("button", { name: "登入", exact: true }).click();
  const topic = page.getByRole("button", { name, exact: true });
  await topic.click();
  const editor = page.getByRole("textbox", { name: "主題筆記" });
  await editor.click();
  const writes: number[] = [];
  let release = () => {};
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/rpc/save_topic_note**", async (route) => {
    writes.push(route.request().postDataJSON().p_expected_version);
    if (writes.length === 1) {
      await delayed;
    } else if (writes.length === 2) {
      await route.fulfill({ status: 403, json: { message: "denied" } });
      return;
    }
    await route.continue();
  });
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 5000);
  await page.keyboard.insertText("甲");
  await page.clock.runFor(700);
  await page.keyboard.insertText("乙");
  await page.clock.runFor(999);
  await expect(page.getByText("尚未儲存", { exact: true })).toBeVisible();
  expect(writes).toEqual([]);
  await page.clock.runFor(1);
  await expect(page.getByText("儲存中…", { exact: true })).toBeVisible();
  await expect.poll(() => writes).toEqual([0]);
  await page.keyboard.insertText("丙");
  await page.clock.runFor(1000);
  expect(writes).toEqual([0]);
  release();
  await expect(page.getByText("儲存失敗", { exact: true })).toBeVisible();
  expect(writes).toEqual([0, 1]);
  await expect(editor).toHaveText("甲乙丙");
  await expect(page.getByText("已儲存", { exact: true })).toHaveCount(0);
  await page.clock.resume();
  await page.getByRole("button", { name: "重試儲存" }).click();
  await expect(page.getByText("已儲存", { exact: true })).toBeVisible();
  expect(writes).toEqual([0, 1, 1]);
  await page.reload();
  await topic.click();
  await expect(editor).toHaveText("甲乙丙");
});

test("conflict keeps both drafts, rechecks both choices and reopens the selected revision", async ({
  page,
}) => {
  const name = "版本選擇";
  await admin.from("topics").insert({ owner_id: userId, name: "版本切換" }).throwOnError();
  const { data: topic } = await admin
    .from("topics")
    .insert({ owner_id: userId, name })
    .select("id")
    .single()
    .throwOnError();
  const other = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  expect((await other.auth.signInWithPassword({ email, password })).error).toBeNull();
  const id = randomUUID();
  async function remoteWrite(version: number, text: string) {
    const { data } = await other
      .rpc("save_topic_note", {
        p_topic_id: topic.id,
        p_document: {
          type: "doc",
          content: [{ type: "paragraph", attrs: { id }, content: [{ type: "text", text }] }],
        },
        p_expected_version: version,
      })
      .throwOnError();
    expect(data).toBe(version + 1);
  }
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const editor = page.getByRole("textbox", { name: "主題筆記" });
  const local = page.getByRole("document", { name: "本機草稿" });
  const remote = page.getByRole("document", { name: /伺服器版本/ });
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await button("登入").click();
  await button(name).click();
  await editor.click();
  await page.route(
    "**/rpc/save_topic_note**",
    (route) => route.fulfill({ status: 503, json: { message: "unavailable" } }),
    { times: 1 },
  );
  await page.keyboard.insertText("本機一");
  await expect(button("重試儲存")).toBeVisible();
  await remoteWrite(0, "遠端一");
  await button("重試儲存").click();
  await expect(local).toHaveText("本機一");
  await expect(remote).toHaveText("遠端一");
  await button("取消").click();
  await expect(editor).toHaveText("本機一");
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("本機一改");
  await button("比較版本").click();
  await expect(local).toHaveText("本機一改");
  await remoteWrite(1, "遠端二");
  await button("保留本機草稿").click();
  await expect(remote).toHaveText("遠端二");
  await expect(local).toHaveText("本機一改");
  await button("保留本機草稿").click();
  await expect(page.getByText("已儲存", { exact: true })).toBeVisible();
  await page.reload();
  await button(name).click();
  await expect(editor).toHaveText("本機一改");
  await remoteWrite(3, "遠端三");
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("本機一改二");
  await button("版本切換").click();
  await expect(page.getByRole("alert")).toContainText("「版本選擇」筆記版本衝突");
  await expect(editor).toHaveText("");
  await button(name).click();
  await expect(remote).toHaveText("遠端三");
  await remoteWrite(4, "遠端四");
  await button("採用伺服器版本").click();
  await expect(remote).toHaveText("遠端四");
  await expect(local).toHaveText("本機一改二");
  await button("採用伺服器版本").click();
  await expect(editor).toHaveText("遠端四");
  await page.reload();
  await button(name).click();
  await expect(editor).toHaveText("遠端四");
  expect(
    (await other.from("topic_notes").select("version").eq("topic_id", topic.id).single()).data,
  ).toEqual({ version: 5 });
});

test("logout pauses a pending timer and waits for edits made during a slow write", async ({
  page,
}) => {
  const name = "登出等待";
  await admin.from("topics").insert({ owner_id: userId, name }).throwOnError();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const editor = page.getByRole("textbox", { name: "主題筆記" });
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await button("登入").click();
  await button(name).click();
  await editor.click();
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const writes: number[] = [];
  await page.route("**/rpc/save_topic_note**", async (route) => {
    writes.push(route.request().postDataJSON().p_expected_version);
    if (writes.length === 1) {
      await gate;
    }
    await route.continue();
  });
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 3000);
  await page.keyboard.insertText("第一版");
  await button("登出").click();
  await page.clock.runFor(1200);
  expect(writes).toEqual([]);
  await button("取消登出").click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("取消後續寫");
  await page.clock.runFor(999);
  expect(writes).toEqual([]);
  await page.clock.runFor(1);
  await expect.poll(() => writes).toEqual([0]);
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("最終版");
  await button("登出").click();
  await button("重試並登出").click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "儲存中…" })).toBeDisabled();
  await page.clock.resume();
  release();
  await expect(button("登入")).toBeVisible();
  expect(writes).toEqual([0, 1]);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await button("登入").click();
  await button(name).click();
  await expect(editor).toHaveText("最終版");
});

test("offline edits survive reload, require a manual retry and keep the original revision", async ({
  page,
  context,
}) => {
  const name = "斷線復原";
  const { data: topic } = await admin
    .from("topics")
    .insert({ owner_id: userId, name })
    .select("id")
    .single()
    .throwOnError();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const editor = page.getByRole("textbox", { name: "主題筆記" });
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await button("登入").click();
  await button(name).click();
  await editor.click();
  const writes: number[] = [];
  await page.route("**/rpc/save_topic_note**", (route) => {
    writes.push(route.request().postDataJSON().p_expected_version);
    return route.continue();
  });
  await page.clock.install();
  await context.setOffline(true);
  await expect(page.getByText(/已離線，可繼續/)).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.keyboard.insertText("離線第一段");
  await page.keyboard.insertText("追加");
  await page.clock.runFor(1600);
  await context.setOffline(false);
  await expect(page.getByText(/草稿尚未儲存，請手動重試/)).toBeVisible();
  await page.clock.runFor(1500);
  await expect(editor).toHaveText("離線第一段追加");
  expect(writes).toEqual([]);
  const remote = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await remote.auth.signInWithPassword({ email, password });
  await remote
    .rpc("save_topic_note", {
      p_topic_id: topic.id,
      p_expected_version: 0,
      p_document: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            attrs: { id: randomUUID() },
            content: [{ type: "text", text: "另一台已儲存" }],
          },
        ],
      },
    })
    .throwOnError();
  await page.reload();
  await button(name).click();
  await button("復原草稿").click();
  await expect(editor).toHaveText("離線第一段追加");
  await page.clock.runFor(1500);
  expect(writes).toEqual([]);
  await button("重試儲存").click();
  await expect(page.getByRole("document", { name: "本機草稿" })).toHaveText("離線第一段追加");
  await expect(page.getByRole("document", { name: /伺服器版本/ })).toHaveText("另一台已儲存");
  expect(writes).toEqual([0]);
  await button("登出").click();
  await button("重試並登出").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await button("捨棄並登出").click();
  await expect(button("登入")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await button("登入").click();
  await button(name).click();
  await expect(editor).toHaveText("另一台已儲存");
});

test("logout protects failed drafts across accounts and retries active and unopened topics", async ({
  page,
  browser,
}) => {
  const names = ["未開啟的草稿", "已開啟的草稿"] as const;
  await admin
    .from("topics")
    .insert(names.map((name) => ({ owner_id: userId, name })))
    .throwOnError();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const editor = page.getByRole("textbox", { name: "主題筆記" });
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await button("登入").click();
  const route = "**/rpc/save_topic_note**";
  await page.route(route, (request) =>
    request.fulfill({ status: 403, json: { message: "denied" } }),
  );
  for (const name of names) {
    await button(name).click();
    await editor.click();
    await page.keyboard.insertText("私人：" + name);
    await button("儲存筆記").click();
    await expect(button("重試儲存")).toBeVisible();
  }
  const { origins } = await page.context().storageState();
  const secondEmail = "other-" + randomUUID() + "@example.invalid";
  const { data, error } = await admin.auth.admin.createUser({
    email: secondEmail,
    password,
    email_confirm: true,
  });
  if (error) {
    throw error;
  }
  const other = await browser.newContext({
    storageState: {
      cookies: [],
      origins: origins.map((origin) => ({
        ...origin,
        localStorage: origin.localStorage.filter((item) => item.name.startsWith("schedule:note:")),
      })),
    },
  });
  try {
    const otherPage = await other.newPage();
    await otherPage.goto("http://127.0.0.1:4173/");
    await otherPage.getByLabel("Email").fill(secondEmail);
    await otherPage.getByLabel("密碼", { exact: true }).fill(password);
    await otherPage.getByRole("button", { name: "登入", exact: true }).click();
    await expect(otherPage.getByText("尚無主題")).toBeVisible();
    await expect(otherPage.getByText(/私人：/)).toHaveCount(0);
    await otherPage.getByRole("button", { name: "登出", exact: true }).click();
    await expect(otherPage.getByRole("button", { name: "登入", exact: true })).toBeVisible();
  } finally {
    await other.close();
    await admin.auth.admin.deleteUser(data.user.id);
  }
  await page.reload();
  await button(names[1]).click();
  await button("復原草稿").click();
  await expect(editor).toHaveText("私人：" + names[1]);
  await button("登出").click();
  await button("取消登出").click();
  await expect(editor).toHaveText("私人：" + names[1]);
  await button("登出").click();
  await button("重試並登出").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await button("取消登出").click();
  await expect(editor).toHaveText("私人：" + names[1]);
  await page.unroute(route);
  await button("登出").click();
  await button("重試並登出").click();
  await expect(button("登入")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await button("登入").click();
  for (const name of names) {
    await button(name).click();
    await expect(editor).toHaveText("私人：" + name);
  }
});

test("rename in place, preserve order and switch only after success", async ({ page }) => {
  const { data, error } = await admin
    .from("topics")
    .insert([
      { owner_id: userId, name: "Book" },
      { owner_id: userId, name: "下一個" },
    ])
    .select("id,name");
  expect(error).toBeNull();
  const id = data?.find((row) => row.name === "Book")?.id;
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await page.getByRole("button", { name: "登入", exact: true }).click();
  const list = page.getByRole("complementary");
  const item = (name: string) => list.getByRole("button", { name, exact: true });
  const heading = (name: string) => page.getByRole("heading", { name, exact: true });
  const input = page.getByLabel("重新命名主題");
  await item("Book").click();
  const original = await list.getByRole("listitem").allTextContents();
  await heading("Book").getByRole("button").click();
  await expect(input).toBeFocused();
  expect(
    await input.evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd]),
  ).toEqual([0, 4]);
  await input.fill("取消修改");
  await input.press("Escape");
  await expect(heading("Book")).toBeVisible();
  await heading("Book").getByRole("button").click();
  await input.fill("下一個");
  await item("下一個").click();
  await expect(page.getByText(/已有同名/)).toBeVisible();
  await expect(input).toHaveValue("下一個");
  await expect(item("Book")).toHaveAttribute("aria-current", "true");
  await input.fill("ＢＯＯＫ");
  await input.press("Enter");
  await expect(heading("ＢＯＯＫ")).toBeVisible();
  await expect(list.getByRole("listitem")).toHaveText(
    original.map((name) => (name === "Book" ? "ＢＯＯＫ" : name)),
  );
  await heading("ＢＯＯＫ").getByRole("button").click();
  await input.fill("新名稱");
  await page.route("**/functions/v1/rename-topic", (route) => route.fulfill({ status: 503 }));
  await item("下一個").click();
  await expect(page.getByText(/無法重新命名/)).toBeVisible();
  await expect(input).toHaveValue("新名稱");
  await expect(item("ＢＯＯＫ")).toHaveAttribute("aria-current", "true");
  await page.unroute("**/functions/v1/rename-topic");
  await item("下一個").click();
  await expect(heading("下一個")).toBeVisible();
  await item("新名稱").click();
  await heading("新名稱").getByRole("button").click();
  await input.fill("最後名稱");
  await input.blur();
  await expect(heading("最後名稱")).toBeVisible();
  expect((await admin.from("topics").select("name").eq("id", id).single()).data).toEqual({
    name: "最後名稱",
  });
});

test("count own topics, reveal clipped names and open a duplicate without another row", async ({
  page,
}) => {
  const long = "測試長名稱".repeat(12);
  const seed = await admin.from("topics").insert(
    Array.from({ length: 30 }, (_, i) => ({
      owner_id: userId,
      name: i === 0 ? long : "測試項目" + i,
    })),
  );
  expect(seed.error).toBeNull();
  const before = await admin
    .from("topics")
    .select("*", { count: "exact", head: true })
    .eq("owner_id", userId);
  const count = before.count ?? 0;
  expect(count).toBeGreaterThanOrEqual(30);
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await page.getByRole("button", { name: "登入", exact: true }).click();
  const list = page.getByRole("complementary");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(list.getByText("主題（" + count + "）")).toBeVisible();
  const row = button(long);
  await row.hover();
  await expect(page.getByRole("tooltip")).toHaveText(long);
  await button("新增主題").hover();
  await row.focus();
  await expect(page.getByRole("tooltip")).toHaveText(long);
  await row.press("Enter");
  await expect(page.getByRole("heading", { name: long })).toBeVisible();
  async function submit(name: string) {
    await button("新增主題").click();
    const field = page.getByLabel("主題名稱");
    await field.fill(name);
    await field.press("Enter");
  }
  await submit("Study");
  const last = list.getByRole("button", { name: "Study", exact: true });
  await expect(last).toBeInViewport({ ratio: 0.99 });
  await expect(last).toHaveAttribute("aria-current", "true");
  await list.getByRole("button", { name: long }).click();
  await submit(" ｓＴＵＤＹ ");
  await button("開啟既有主題").click();
  await expect(page.getByRole("heading", { name: "Study" })).toBeVisible();
  await expect(last).toHaveAttribute("aria-current", "true");
  await expect(list.getByText("主題（" + (count + 1) + "）")).toBeVisible();
  expect(
    (await admin.from("topics").select("*", { count: "exact", head: true }).eq("owner_id", userId))
      .count,
  ).toBe(count + 1);
});

test("format text, filter pasted resources and reject unsafe saved links", async ({ page }) => {
  const name = "格式測試";
  const topicRow = await admin
    .from("topics")
    .insert({ owner_id: userId, name })
    .select("id")
    .single();
  expect(topicRow.error).toBeNull();
  const external: string[] = [];
  await page.route("https://asset.invalid/**", (route) => {
    external.push(route.request().url());
    return route.abort();
  });
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("登入").click();
  await button(name).click();
  const editor = page.getByRole("textbox", { name: "主題筆記" });
  await editor.click();
  await page.keyboard.insertText("文字");
  await editor.press("ControlOrMeta+a");
  await button("粗體").click();
  await button("斜體").click();
  await button("新增連結").click();
  const input = page.getByLabel("連結網址");
  await input.fill("javascript:alert(1)");
  await button("套用").click();
  await expect(page.getByRole("alert")).toContainText("HTTPS");
  await input.fill("https://example.com/one");
  await button("套用").click();
  await expect(editor.locator("a")).toHaveAttribute("href", "https://example.com/one");
  await button("修改連結").click();
  await input.fill("https://example.com/two");
  await button("套用").click();
  await button("儲存筆記").click();
  await expect(page.getByText("已儲存", { exact: true })).toBeVisible();
  await page.reload();
  await button(name).click();
  await expect(editor.locator("a")).toHaveAttribute("href", "https://example.com/two");
  await expect(editor.locator("strong em")).toHaveText("文字");
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await button("移除連結").click();
  await button("粗體").click();
  await button("斜體").click();
  await expect(editor.locator("strong,em,a")).toHaveCount(0);
  await editor.evaluate((node) => {
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File(["file"], "test.pdf", { type: "application/pdf" }));
    clipboardData.setData(
      "text/html",
      `<p><strong>粗</strong><i>斜</i><a href="https://example.org/" onclick="document.title='unsafe'">安全</a>
      <a href="jav&#x61;script:alert(1)">文字</a><script>document.title='unsafe'</script>
      <img src="https://asset.invalid/image" onerror="document.title='unsafe'">
      <iframe src="https://asset.invalid/frame"></iframe><span style="background:url(https://asset.invalid/x)">尾</span></p>`,
    );
    node.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
    );
  });
  await expect(editor.locator("strong")).toHaveText("粗");
  await expect(editor.locator("em")).toHaveText("斜");
  await expect(editor.locator("a")).toHaveAttribute("href", "https://example.org/");
  await expect(editor.locator("[onclick],img,iframe,script,object")).toHaveCount(0);
  await expect(page).not.toHaveTitle("unsafe");
  await button("儲存筆記").click();
  await expect(page.getByText("已儲存", { exact: true })).toBeVisible();
  const unsafe = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        attrs: { id: randomUUID() },
        content: [
          {
            type: "text",
            text: "unsafe",
            marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
          },
        ],
      },
    ],
  };
  const result = await admin
    .from("topic_notes")
    .update({ document: unsafe })
    .eq("topic_id", topicRow.data?.id)
    .select("topic_id")
    .single();
  expect(result.error).toBeNull();
  await page.reload();
  await button(name).click();
  await expect(page.getByRole("alert")).toContainText("無法開啟這份筆記");
  await expect(editor).toHaveCount(0);
  expect(external).toEqual([]);
});

test("format mixed pasted blocks and links survive reopening", async ({ page }) => {
  const name = "混合格式貼上";
  expect((await admin.from("topics").insert({ owner_id: userId, name })).error).toBeNull();
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("登入").click();
  await button(name).click();
  const editor = page.getByRole("textbox", { name: "主題筆記" });
  await editor.click();
  await editor.evaluate((node) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      "text/html",
      `<h2>讀書清單</h2>
    <ul><li><p><strong><a href="https://example.org/book">書目</a></strong></p></li></ul>
    <ol start="3"><li><p><em>閱讀</em></p></li></ol>
    <ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked></label><div><p>完成</p></div></li></ul>`,
    );
    node.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
    );
  });
  async function verifyBlocks() {
    await expect(editor.locator("h2")).toHaveText("讀書清單");
    await expect(editor.locator("ul strong a")).toHaveAttribute("href", "https://example.org/book");
    await expect(editor.locator("ol[start='3'] em")).toHaveText("閱讀");
    await expect(editor.getByRole("checkbox", { name: "完成" })).toBeChecked();
  }
  await verifyBlocks();
  await expect(page.getByText("已儲存", { exact: true })).toBeVisible();
  await page.reload();
  await button(name).click();
  await verifyBlocks();
});

test("note paragraphs keep their identity after a failed save, retry and reload", async ({
  page,
}) => {
  const name = "段落測試";
  expect((await admin.from("topics").insert({ owner_id: userId, name })).error).toBeNull();
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  await page.getByRole("button", { name: "登入", exact: true }).click();
  const topic = page.getByRole("button", { name, exact: true });
  await topic.click();
  const editor = page.getByRole("textbox", { name: "主題筆記" });
  await expect(editor.locator("p")).toHaveAttribute("data-placeholder", "點一下，開始寫筆記…");
  await editor.click();
  await page.keyboard.insertText("第一段");
  await page.keyboard.press("Enter");
  await page.keyboard.insertText("第二段");
  const paragraphs = editor.locator("p");
  await expect(paragraphs).toHaveText(["第一段", "第二段"]);
  const ids = await paragraphs.evaluateAll((nodes) => nodes.map((node) => node.dataset.id));
  expect(ids.every(Boolean)).toBe(true);
  expect(new Set(ids).size).toBe(2);
  await page.route(
    "**/rpc/save_topic_note**",
    (route) => route.fulfill({ status: 403, json: { message: "denied" } }),
    { times: 1 },
  );
  await page.getByRole("button", { name: "儲存筆記" }).click();
  await expect(page.getByText("儲存失敗", { exact: true })).toBeVisible();
  await expect(page.getByText("已儲存", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "重試儲存" }).click();
  await expect(page.getByText("已儲存", { exact: true })).toBeVisible();
  await page.reload();
  await topic.click();
  await expect(paragraphs).toHaveText(["第一段", "第二段"]);
  expect(await paragraphs.evaluateAll((nodes) => nodes.map((node) => node.dataset.id))).toEqual(
    ids,
  );
});

test("blocks preserve headings, lists and checks while history stays in one editor", async ({
  page,
}) => {
  const names = ["區塊測試", "無復原歷史"];
  expect(
    (await admin.from("topics").insert(names.map((name) => ({ owner_id: userId, name })))).error,
  ).toBeNull();
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("登入").click();
  await button("區塊測試").click();
  const editor = page.getByRole("textbox", { name: "主題筆記" });
  const check = editor.getByRole("checkbox");
  const enter = () => page.keyboard.press("Enter");
  async function saveAndReopen() {
    const save = button("儲存筆記");
    if (await save.isEnabled()) {
      await save.click();
    }
    await expect(page.getByText("已儲存", { exact: true })).toBeVisible();
    await page.reload();
    await button("區塊測試").click();
    await expect(editor).toBeVisible();
    await expect(button("復原")).toBeDisabled();
  }
  await editor.click();
  for (const level of [1, 2, 3]) {
    await page.keyboard.insertText("章節" + level);
    await button("H" + level).click();
    await expect(editor.locator("h" + level)).toHaveText("章節" + level);
    await enter();
  }
  for (const label of ["項目清單", "編號清單"]) {
    await page.keyboard.insertText(label + "內容");
    await button(label).click();
    await enter();
    await enter();
  }
  await page.keyboard.insertText("閱讀");
  await button("勾選清單").click();
  await check.check();
  await button("復原").click();
  await expect(check).not.toBeChecked();
  await button("重做").click();
  await expect(check).toBeChecked();
  await saveAndReopen();
  await expect(editor.locator("h1,h2,h3")).toHaveText(["章節1", "章節2", "章節3"]);
  await expect(editor.locator("ul:not([data-type]) > li")).toHaveText("項目清單內容");
  await expect(editor.locator("ol > li")).toHaveText("編號清單內容");
  await expect(check).toBeChecked();
  await check.uncheck();
  await button("儲存筆記").click();
  await expect(page.getByText("已儲存", { exact: true })).toBeVisible();
  await button("無復原歷史").click();
  await expect(button("復原")).toBeDisabled();
  await expect(editor).toHaveText("");
  await button("區塊測試").click();
  await expect(check).not.toBeChecked();
  await expect(check).toBeVisible();
});

test("slash commands and Markdown preserve ordinary text, undo and reopen", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 420 });
  const name = "快捷輸入測試";
  expect((await admin.from("topics").insert({ owner_id: userId, name })).error).toBeNull();
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("密碼", { exact: true }).fill(password);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("登入").click();
  await button(name).click();
  const editor = page.getByRole("textbox", { name: "主題筆記" });
  const menu = page.getByRole("menu", { name: "插入區塊" });
  const key = (key: string) => page.keyboard.press(key);
  await editor.click();
  await page.keyboard.type("C# - ");
  await page.keyboard.insertText("原文");
  await key("/");
  await expect(menu.getByRole("menuitem")).toHaveCount(7);
  await key("ArrowUp");
  await expect(menu.getByRole("menuitem", { name: "勾選清單" })).toBeInViewport();
  await key("Escape");
  await expect(menu).toHaveCount(0);
  await expect(editor.locator("p")).toHaveText("C# - 原文");
  await page.keyboard.type("a/b");
  await expect(menu).toHaveCount(0);
  await expect(editor.locator("p")).toHaveText("C# - 原文a/b");
  await key("Enter");
  await key("/");
  await key("ArrowDown");
  await key("ArrowDown");
  await key("Enter");
  await expect(editor.locator("h2")).toHaveCount(1);
  await button("復原").click();
  await expect(editor.locator("h2")).toHaveCount(0);
  await button("重做").click();
  await page.keyboard.insertText("章節");
  await expect(editor.locator("h2")).toHaveText("章節");
  await key("Enter");
  await key("/");
  await menu.getByRole("menuitem", { name: "勾選清單" }).click();
  await page.keyboard.insertText("勾選");
  await expect(editor.getByRole("checkbox")).toBeVisible();
  await key("Enter");
  await key("Enter");
  await page.keyboard.type("# ");
  await expect(editor.locator("h1")).toHaveCount(1);
  await button("復原").click();
  await expect(editor.locator("h1")).toHaveCount(0);
  await expect(editor.locator("p").last()).toContainText("#");
  await button("重做").click();
  await page.keyboard.insertText("摘要");
  await key("Enter");
  await page.keyboard.type("- ");
  await page.keyboard.insertText("清單");
  await expect(page.getByText("已儲存", { exact: true })).toBeVisible();
  await page.reload();
  await button(name).click();
  await expect(editor.locator("h1")).toHaveText("摘要");
  await expect(editor.locator("h2")).toHaveText("章節");
  await expect(editor.getByRole("checkbox")).toBeVisible();
  await expect(editor.locator("ul:not([data-type]) > li")).toHaveText("清單");
});
