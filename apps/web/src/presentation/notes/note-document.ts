import { z } from "zod";

const text = z.strictObject({ type: z.literal("text"), text: z.string().min(1) });
const paragraph = z.strictObject({
  type: z.literal("paragraph"),
  attrs: z.strictObject({ id: z.uuid() }),
  content: z.array(text).default([]),
});

export const noteDocument = z.strictObject({
  type: z.literal("doc"),
  content: z
    .array(paragraph)
    .min(1)
    .refine((blocks) => {
      const ids = new Set(blocks.map((block) => block.attrs.id));
      return ids.size === blocks.length;
    }),
});
