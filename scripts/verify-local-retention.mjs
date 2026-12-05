import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { client, localCredentials, result } from "./local-supabase.mjs";

const table = "isolation_probe";

function db(command) {
  execFileSync("pnpm", [`db:${command}`], { stdio: "inherit" });
}

async function signInAfterRestart(url, anonKey, email, password, userId) {
  for (let attempt = 1; attempt <= 10; attempt++) {
    const session = client(url, anonKey);
    const login = await session.auth.signInWithPassword({ email, password });
    if (!login.error) {
      assert.equal(login.data.user?.id, userId);
      return session;
    }
    if (login.error.message !== "fetch failed" || attempt === 10) {
      throw new Error(`重新啟動後登入: ${login.error.message}`);
    }
    await setTimeout(1000);
  }
  throw new Error("重新啟動後無法登入");
}

async function verify() {
  const { url, anonKey, adminKey } = localCredentials();
  const admin = client(url, adminKey);
  const email = `retention-${randomUUID()}@example.invalid`;
  const password = `${randomUUID()}Aa1!`;
  let userId;
  let databaseRunning = true;

  try {
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    userId = result(created.data?.user, created.error, "建立保留測試帳號")?.id;
    assert.ok(userId);
    const before = client(url, anonKey);
    const loginBefore = await before.auth.signInWithPassword({ email, password });
    assert.equal(result(loginBefore.data?.user, loginBefore.error, "停機前登入")?.id, userId);
    const inserted = await before
      .from(table)
      .insert({ owner_id: userId, value: "retained" })
      .select()
      .single();
    const row = result(inserted.data, inserted.error, "停機前寫入");

    databaseRunning = false;
    db("stop");
    db("start");
    databaseRunning = true;

    const after = await signInAfterRestart(url, anonKey, email, password, userId);
    const read = await after.from(table).select("id,value").eq("id", row.id).single();
    assert.equal(result(read.data, read.error, "重新啟動後讀回").value, "retained");
    console.log("本機資料保留驗證通過：停止、重啟後同一帳號讀回同一筆資料。");
  } finally {
    if (userId && databaseRunning) {
      const cleanup = client(url, adminKey);
      const { error } = await cleanup.auth.admin.deleteUser(userId);
      assert.ifError(error);
      const remaining = await cleanup.from(table).select("id").eq("owner_id", userId);
      assert.deepEqual(result(remaining.data, remaining.error, "清理後檢查"), []);
    }
  }
}

verify().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
