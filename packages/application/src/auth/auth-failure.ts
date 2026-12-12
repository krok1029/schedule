export type AuthFailureCode =
  | "invalid-email"
  | "missing-password"
  | "invalid-credentials"
  | "session-expired"
  | "rate-limited"
  | "unavailable"
  | "sign-out-unconfirmed";

export class AuthFailure extends Error {
  constructor(readonly code: AuthFailureCode) {
    super(code);
    this.name = "AuthFailure";
  }
}
export function authFailureCode(error: unknown): AuthFailureCode {
  return error instanceof AuthFailure ? error.code : "unavailable";
}
