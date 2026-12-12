export { AuthSession } from "./auth/auth-session";
export { AuthFailure, type AuthFailureCode } from "./auth/auth-failure";
export { parseSignInInput, type SignInInput } from "./auth/sign-in-input";
export type { AuthGateway, AuthClock, AuthState } from "./auth/ports";
export type { Identity } from "@schedule/domain";

export type TopicReader = (ownerId: string) => Promise<readonly { id: string; name: string }[]>;

export { inspectTopicName } from "@schedule/domain";
export type TopicCreator = (
  ownerId: string,
  name: string,
) => Promise<{ id: string; name: string } | { problem: "duplicate"; existingId: string }>;
export type TopicDetailReader = (
  ownerId: string,
  id: string,
) => Promise<{ id: string; name: string }>;
export type TopicRenamer = (
  ownerId: string,
  topicId: string,
  name: string,
) => Promise<{ id: string; name: string } | { problem: "duplicate" }>;
export { NoteConflict, type TopicNotes } from "./topic-notes";
