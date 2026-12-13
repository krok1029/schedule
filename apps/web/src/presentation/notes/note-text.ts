import { z } from "zod";

export function safeLink(href: string) {
  if (!/^https?:\/\//i.test(href) || /[\s\\]/.test(href) || !URL.canParse(href)) {
    return false;
  }
  const url = new URL(href);
  return !url.username && !url.password;
}

const mark = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("bold") }),
  z.strictObject({ type: z.literal("italic") }),
  z.strictObject({
    type: z.literal("link"),
    attrs: z.strictObject({ href: z.string().refine(safeLink) }),
  }),
]);

const plain = z.strictObject({ type: z.literal("text"), text: z.string().min(1) });
export const text = z.union([
  plain,
  plain.extend({
    marks: z
      .array(mark)
      .refine((marks) => new Set(marks.map((entry) => entry.type)).size === marks.length),
  }),
]);
