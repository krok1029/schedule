export { AuthSession } from "./auth/auth-session";
export { AuthFailure, type AuthFailureCode } from "./auth/auth-failure";
export { parseSignInInput, type SignInInput } from "./auth/sign-in-input";
export type { AuthGateway, AuthClock, AuthState } from "./auth/ports";
export type { Identity } from "@schedule/domain";

export type TopicReader = (ownerId: string) => Promise<readonly { id: string; name: string }[]>;
