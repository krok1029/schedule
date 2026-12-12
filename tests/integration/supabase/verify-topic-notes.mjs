import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export async function verifyTopicNotes(admin, anonymous, owner, other, ownerId, otherId) {
  const topicId = randomUUID();
  const topic = await admin
    .from("topics")
    .insert({ id: topicId, owner_id: ownerId, name: "筆記測試" });
  assert.equal(topic.error, null);
  const id = randomUUID();
  const document = (text) => ({
    type: "doc",
    content: [{ type: "paragraph", attrs: { id }, content: [{ type: "text", text }] }],
  });
  const read = (client) => client.from("topic_notes").select().eq("topic_id", topicId);
  const save = (client, version, text) =>
    client.rpc("save_topic_note", {
      p_topic_id: topicId,
      p_document: document(text),
      p_expected_version: version,
    });

  const original = { topic_id: topicId, owner_id: ownerId, version: 1, document: document("初稿") };
  for (const actor of [anonymous, other]) {
    assert.equal((await save(actor, 0, "越權新增")).error?.code, "42501");
    assert.equal((await actor.from("topic_notes").insert(original)).error?.code, "42501");
  }
  assert.equal(
    (await owner.from("topic_notes").insert({ ...original, owner_id: otherId })).error?.code,
    "42501",
  );
  assert.equal((await save(owner, 0, "初稿")).data, 1);
  assert.equal((await save(owner, 0, "過期新增")).error?.message, "note_conflict");
  assert.equal((await read(anonymous)).error?.code, "42501");
  assert.deepEqual((await read(other)).data, []);
  for (const actor of [anonymous, other, owner]) {
    assert.equal(
      (await actor.from("topic_notes").update({ version: 9 }).eq("topic_id", topicId)).error?.code,
      "42501",
    );
    assert.equal(
      (await actor.from("topic_notes").delete().eq("topic_id", topicId)).error?.code,
      "42501",
    );
  }
  assert.equal((await save(other, 1, "越權更新")).error?.code, "42501");
  assert.deepEqual((await read(owner)).data, [original]);

  const drafts = ["修訂甲", "修訂乙"];
  const writes = await Promise.all(drafts.map((text) => save(owner, 1, text)));
  const winner = writes.findIndex(({ data }) => data === 2);
  assert.ok(winner >= 0);
  assert.equal(writes[1 - winner].error?.message, "note_conflict");
  assert.equal((await save(owner, 1, "過期重試")).error?.message, "note_conflict");
  assert.deepEqual((await read(owner)).data, [
    { ...original, version: 2, document: document(drafts[winner]) },
  ]);
  assert.equal((await admin.from("topics").delete().eq("id", topicId)).error, null);
  assert.deepEqual((await read(owner)).data, []);
  console.log("主題筆記 API 驗證通過，包含資料隔離、版本競爭與刪除連動。");
}
