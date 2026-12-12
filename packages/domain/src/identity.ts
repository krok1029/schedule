export type Identity = Readonly<{ id: string; email: string; expiresAt: number }>;

// Authentication expires at the boundary, independently of a platform's clock implementation.
export function isIdentityExpired(identity: Identity, nowMs: number): boolean {
  return identity.expiresAt * 1000 <= nowMs;
}
