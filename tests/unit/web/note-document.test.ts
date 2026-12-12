import { describe, expect, it } from "vitest";

import { noteDocument } from "../../../apps/web/src/presentation/notes/note-document";

const paragraph = { type: "paragraph", attrs: { id: crypto.randomUUID() } };
const text = { type: "text", text: "<script>純文字</script>" };

describe("note document decoding", () => {
  it("preserves block identity, order, blank lines and literal text", () => {
    const first = { ...paragraph, attrs: { id: crypto.randomUUID() }, content: [text] };
    const doc = { type: "doc", content: [first, paragraph] };
    expect(noteDocument.parse(doc).content).toEqual([first, { ...paragraph, content: [] }]);
  });

  it.each([
    [],
    [paragraph, paragraph],
    [{ type: "paragraph" }],
    [{ ...paragraph, attrs: { id: "bad-id" } }],
    [{ ...paragraph, content: [{ ...text, text: "" }] }],
    [{ ...paragraph, content: [{ ...text, marks: [{ type: "unknown" }] }] }],
    [{ ...paragraph, type: "image" }],
  ])("rejects malformed or unsupported content (%#)", (...content) => {
    expect(noteDocument.safeParse({ type: "doc", content }).success).toBe(false);
  });
});

describe("heading and list contracts", () => {
  const attrs = () => ({ id: crypto.randomUUID() });
  const heading = { type: "heading", attrs: { ...attrs(), level: 3 }, content: [text] };
  const taskItem = {
    type: "taskItem",
    attrs: { ...attrs(), checked: false },
    content: [paragraph],
  };
  const tasks = { type: "taskList", attrs: attrs(), content: [taskItem] };
  const unordered = {
    type: "bulletList",
    attrs: attrs(),
    content: [
      { type: "listItem", attrs: attrs(), content: [{ ...paragraph, attrs: attrs() }, tasks] },
    ],
  };
  const accepts = (...content: unknown[]) =>
    noteDocument.safeParse({ type: "doc", content }).success;

  it("validates the whole tree, including identities across nesting levels", () => {
    expect(accepts(heading, unordered)).toBe(true);
    expect(accepts(unordered, paragraph)).toBe(false);
  });

  it("rejects unknown headings, malformed checkboxes and incomplete items", () => {
    expect(accepts({ ...heading, attrs: { ...attrs(), level: 4 } })).toBe(false);
    expect(
      accepts({ ...tasks, content: [{ ...taskItem, attrs: { ...attrs(), checked: "false" } }] }),
    ).toBe(false);
    expect(accepts({ ...unordered, content: [taskItem] })).toBe(false);
    expect(
      accepts({
        ...unordered,
        content: [{ type: "listItem", attrs: attrs(), content: [heading] }],
      }),
    ).toBe(false);
  });
});
