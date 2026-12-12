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
