import { isIdentityExpired } from "@schedule/domain";
import { expect, it } from "vitest";

it.each([
  [999, false],
  [1000, true],
  [1001, true],
])("expires exactly at the session boundary (%s ms)", (nowMs, expired) => {
  expect(isIdentityExpired({ id: "a", email: "a@example.invalid", expiresAt: 1 }, nowMs)).toBe(
    expired,
  );
});
