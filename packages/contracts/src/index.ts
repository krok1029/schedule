import { z } from "zod";

const previewNameSchema = z.string().trim().min(1).max(80);

export function validatePreviewName(input: string) {
  const result = previewNameSchema.safeParse(input);
  return result.success
    ? ({ ok: true, value: result.data } as const)
    : ({ ok: false, message: "名稱需為 1 至 80 字，且不可全空白。" } as const);
}
