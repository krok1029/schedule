import { describe, expect, it } from "vitest";

import { validatePreviewName } from "../../../packages/shared-input/src/index";

describe("shared preview validation", () => {
  it("trims accepted input", () => {
    expect(validatePreviewName("  英文學習  ")).toEqual({ ok: true, value: "英文學習" });
  });
  it("rejects empty and overlong inputs", () => {
    expect(validatePreviewName("  ").ok).toBe(false);
    expect(validatePreviewName("a".repeat(81)).ok).toBe(false);
    expect(validatePreviewName("a".repeat(80)).ok).toBe(true);
  });
});
