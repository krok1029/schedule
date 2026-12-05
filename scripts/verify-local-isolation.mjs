import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const table = "isolation_probe";

function localCredentials() {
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

function client(url, key) {
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

function result(data, error, label) {
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}

async function verify() {
  const { url, anonKey, adminKey } = localCredentials();
  const admin = client(url, adminKey);
  const created = [];
  const marker = randomUUID();
  const password = `${randomUUID()}Aa1!`;

  try {
    for (const name of ["a", "b"]) {
      const email = `rls-${marker}-${name}@example.invalid`;
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      const user = result(data?.user, error, `建立測試使用者 ${name}`);
      assert.ok(user?.id);
      created.push({ email, id: user.id });
    }

    const users = [];
    for (const user of created) {
      const session = client(url, anonKey);
      const { data, error } = await session.auth.signInWithPassword({
        email: user.email,
        password,
      });
      assert.equal(result(data?.user, error, "一般使用者登入")?.id, user.id);
      users.push(session);
    }
    const [a, b] = users;
    const [ownerA, ownerB] = created;
    const insertA = await a
      .from(table)
      .insert({ owner_id: ownerA.id, value: "A" })
      .select()
      .single();
    const rowA = result(insertA.data, insertA.error, "A 寫入自己的資料");
    const insertB = await b
      .from(table)
      .insert({ owner_id: ownerB.id, value: "B" })
      .select()
      .single();
    const rowB = result(insertB.data, insertB.error, "B 寫入自己的資料");

    for (const [actor, own, other] of [
      [a, rowA, rowB],
      [b, rowB, rowA],
    ]) {
      const ownRead = await actor.from(table).select("id,value").eq("id", own.id);
      assert.equal(result(ownRead.data, ownRead.error, "讀取自己資料").length, 1);
      const crossRead = await actor.from(table).select("id").eq("id", other.id);
      assert.deepEqual(result(crossRead.data, crossRead.error, "跨帳戶讀取"), []);
      const crossUpdate = await actor
        .from(table)
        .update({ value: "unauthorized" })
        .eq("id", other.id)
        .select("id");
      assert.deepEqual(result(crossUpdate.data, crossUpdate.error, "跨帳戶修改"), []);
      const crossDelete = await actor.from(table).delete().eq("id", other.id).select("id");
      assert.deepEqual(result(crossDelete.data, crossDelete.error, "跨帳戶刪除"), []);
    }

    const crossInsert = await a.from(table).insert({ owner_id: ownerB.id, value: "unauthorized" });
    assert.ok(crossInsert.error, "不應允許 A 替 B 寫入");
    const ownUpdate = await a
      .from(table)
      .update({ value: "A-updated" })
      .eq("id", rowA.id)
      .select("value")
      .single();
    assert.equal(result(ownUpdate.data, ownUpdate.error, "更新自己資料").value, "A-updated");

    const freshB = client(url, anonKey);
    const login = await freshB.auth.signInWithPassword({ email: ownerB.email, password });
    result(login.data?.user, login.error, "B 重新登入");
    const retained = await freshB.from(table).select("value").eq("id", rowB.id).single();
    assert.equal(result(retained.data, retained.error, "重新登入後讀取").value, "B");
    const ownDelete = await b.from(table).delete().eq("id", rowB.id).select("id");
    assert.equal(result(ownDelete.data, ownDelete.error, "刪除自己資料").length, 1);

    console.log(
      "本機 RLS 驗證通過：雙帳戶各自讀寫、跨帳戶讀取／修改／刪除／插入拒絕、重登與清理。",
    );
  } finally {
    const cleanupErrors = [];
    for (const user of created) {
      const { error } = await admin.auth.admin.deleteUser(user.id);
      if (error) cleanupErrors.push(`清理測試使用者失敗 (${user.id}): ${error.message}`);
    }
    assert.equal(cleanupErrors.length, 0, cleanupErrors.join("; "));
    if (created.length) {
      const remaining = await admin
        .from(table)
        .select("id")
        .in(
          "owner_id",
          created.map(({ id }) => id),
        );
      assert.deepEqual(result(remaining.data, remaining.error, "清理後檢查"), []);
    }
  }
}

verify().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
