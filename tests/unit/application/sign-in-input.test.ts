import { parseSignInInput, AuthFailure } from "@schedule/application";
import { expect, it } from "vitest";

it("should validate the login boundary without inventing a password policy", () => {
  expect(() => parseSignInInput("wrong", "x")).toThrow(AuthFailure);
  expect(() => parseSignInInput("a@example.com", "")).toThrow(AuthFailure);
  expect(parseSignInInput("a@example.com", "x")).toEqual({ email: "a@example.com", password: "x" });
});
