import type { JSONContent } from "@tiptap/core";
import { z } from "zod";

const text = z.strictObject({ type: z.literal("text"), text: z.string().min(1) });
const id = z.uuid();
const paragraph = z.strictObject({
  type: z.literal("paragraph"),
  attrs: z.strictObject({ id }),
  content: z.array(text).default([]),
});

const heading = z.strictObject({
  type: z.literal("heading"),
  attrs: z.strictObject({ id, level: z.literal([1, 2, 3]) }),
  content: z.array(text).default([]),
});

// Tiptap list items start with a paragraph and can then contain nested blocks.
const listItem = z.strictObject({
  type: z.literal("listItem"),
  attrs: z.strictObject({ id }),
  content: z.tuple(
    [paragraph],
    z.lazy(() => block),
  ),
});

const taskItem = z.strictObject({
  type: z.literal("taskItem"),
  attrs: z.strictObject({ id, checked: z.boolean() }),
  content: z.array(paragraph).min(1),
});

const block: z.ZodType<JSONContent> = z.discriminatedUnion("type", [
  paragraph,
  heading,
  z.strictObject({
    type: z.literal("bulletList"),
    attrs: z.strictObject({ id }),
    content: z.array(listItem).min(1),
  }),
  z.strictObject({
    type: z.literal("orderedList"),
    attrs: z.strictObject({
      id,
      start: z.int(),
      type: z.enum(["1", "a", "A", "i", "I"]).nullable(),
    }),
    content: z.array(listItem).min(1),
  }),
  z.strictObject({
    type: z.literal("taskList"),
    attrs: z.strictObject({ id }),
    content: z.array(taskItem).min(1),
  }),
]);

function uniqueBlockIds(blocks: JSONContent[], ids = new Set<string>()): boolean {
  for (const node of blocks) {
    if (node.type === "text") {
      continue;
    }
    const id = node.attrs?.id;
    if (typeof id !== "string" || ids.has(id)) {
      return false;
    }
    ids.add(id);
    if (node.content && !uniqueBlockIds(node.content, ids)) {
      return false;
    }
  }
  return true;
}

export const noteDocument = z.strictObject({
  type: z.literal("doc"),
  content: z
    .array(block)
    .min(1)
    .refine((blocks) => uniqueBlockIds(blocks)),
});
