import { expect, it } from "vitest";

import { LocalDrafts } from "../../../apps/web/src/presentation/notes/local-drafts";

function browserStorage() {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    key: (index: number) => [...data.keys()][index] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}
const doc = {
  type: "doc",
  content: [{ type: "paragraph", attrs: { id: crypto.randomUUID() }, content: [] }],
};
it("restores only valid snapshots of the signed-in account and preserves their base revision", () => {
  const storage = browserStorage();
  const first = new LocalDrafts("one", () => storage);
  const topic = crypto.randomUUID();
  first.put(topic, doc, 3);
  first.put(crypto.randomUUID(), { type: "unknown" }, 0);
  storage.setItem("schedule:note:one:" + crypto.randomUUID(), "{");
  const other = new LocalDrafts("two", () => storage);
  expect(other.ids()).toEqual([]);
  other.put(topic, doc, 5);
  const restored = new LocalDrafts("one", () => storage);
  expect(restored.ids()).toEqual([topic]);
  expect(restored.get(topic)).toMatchObject({ document: doc, version: 3 });
  restored.clear(topic, restored.get(topic)?.document);
  expect(new LocalDrafts("one", () => storage).ids()).toEqual([]);
  expect(new LocalDrafts("two", () => storage).get(topic)?.version).toBe(5);
});
it("preserves newer snapshots after a late acknowledgement, including across tabs", () => {
  const storage = browserStorage();
  const first = new LocalDrafts("one", () => storage);
  const topic = crypto.randomUUID();
  first.put(topic, doc, 0);
  const second = new LocalDrafts("one", () => storage);
  second.put(topic, { ...doc }, 1);
  first.clear(topic, doc);
  second.clear(topic, doc);
  expect(second.ids()).toEqual([topic]);
  expect(new LocalDrafts("one", () => storage).get(topic)?.version).toEqual(1);
});
it("keeps a draft in memory if local storage is disabled", () => {
  const book = new LocalDrafts("one", () => {
    throw new Error("disabled");
  });
  expect(book.put("topic", doc, 2)).toBe(false);
  expect(book.get("topic")?.document).toBe(doc);
});
