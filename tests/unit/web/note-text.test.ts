import { expect, it } from "vitest";

import { text } from "../../../apps/web/src/presentation/notes/note-text";

const link = (href: string) => ({ type: "link", attrs: { href } });
const parse = (...marks: unknown[]) =>
  text.safeParse({ type: "text", text: "文字", marks }).success;
it("accepts supported inline styles and ordinary web links", () => {
  expect(parse({ type: "bold" }, { type: "italic" }, link("https://example.org/?a=1#part"))).toBe(
    true,
  );
  expect(parse(link("http://example.org/"))).toBe(true);
});
it.each([
  "javascript:alert(1)",
  "data:text/html,unsafe",
  "//example.org",
  "https://user:password@example.org",
  "https://",
  "https://example.org\n",
])("rejects unsafe link %s", (href) => {
  expect(parse(link(href))).toBe(false);
});
it("rejects extra attributes and conflicting marks", () => {
  expect(parse({ type: "link", attrs: { href: "https://example.org", onclick: "alert(1)" } })).toBe(
    false,
  );
  expect(parse(link("https://example.org"), link("https://example.com"))).toBe(false);
});
