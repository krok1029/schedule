import type { Identity } from "@schedule/domain";

import type { AuthFailureCode } from "./auth-failure";
import type { SignInInput } from "./sign-in-input";

export interface AuthGateway {
  current(): Promise<Identity | null>;
  signIn(input: SignInInput): Promise<void>;
  signOut(): Promise<void>;
  // Callbacks are synchronous notifications; implementations must not await callers.
  subscribe(callback: (signedOut: boolean) => void): () => void;
}
export interface AuthClock {
  nowMs(): number;
  after(delayMs: number, callback: () => void): () => void;
  defer(callback: () => void): void;
}
export type AuthState =
  | Readonly<{ status: "signed-in"; user: Identity; failure: null }>
  | Readonly<{ status: "checking"; user: null; failure: null }>
  | Readonly<{ status: "signed-out"; user: null; failure: AuthFailureCode | null }>
  | Readonly<{ status: "error"; user: null; failure: AuthFailureCode }>;
