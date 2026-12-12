import { z } from "zod";

import { text } from "./note-text";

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
