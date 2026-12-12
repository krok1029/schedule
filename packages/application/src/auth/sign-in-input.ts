import { z } from "zod";

import { AuthFailure } from "./auth-failure";

const schema = z.object({ email: z.email().trim(), password: z.string().min(1) });
export type SignInInput = Readonly<{ email: string; password: string }>;
export function parseSignInInput(email: string, password: string): SignInInput {
  const result = schema.safeParse({ email, password });
  if (!result.success) {
    throw new AuthFailure(
      result.error.issues[0]?.path[0] === "password" ? "missing-password" : "invalid-email",
    );
  }
  return result.data;
}
