import { AuthFailure, type AuthGateway } from "@schedule/application";
import type { Identity } from "@schedule/domain";
import { createClient, type SupabaseClient, type AuthError } from "@supabase/supabase-js";
import { z } from "zod";

import { isPublicKey } from "../public-key";

export function createAuthClient(url: unknown, key: unknown): SupabaseClient | null {
  const parsed = z.object({ url: z.url(), key: z.string().min(1) }).safeParse({ url, key });
  if (!parsed.success) {
    return null;
  }
  const endpoint = new URL(parsed.data.url);
  if (
    endpoint.protocol !== "https:" &&
    !(
      endpoint.protocol === "http:" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(endpoint.hostname)
    )
  ) {
    return null;
  }
  const publicKey = parsed.data.key;
  if (!isPublicKey(publicKey)) {
    return null;
  }
  return createClient(endpoint.href, publicKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
}

function authError(error: AuthError | null): Error {
  if (error?.code === "invalid_credentials") {
    return new AuthFailure("invalid-credentials");
  }
  if (error?.status === 429) {
    return new AuthFailure("rate-limited");
  }
  if (error?.status === 401 || error?.status === 403 || error?.code === "refresh_token_not_found") {
    return new AuthFailure("session-expired");
  }
  return new AuthFailure("unavailable");
}

export function supabaseAuth(client: SupabaseClient): AuthGateway {
  return {
    async current(): Promise<Identity | null> {
      const session = await client.auth.getSession();
      if (session.error) {
        throw authError(session.error);
      }
      if (!session.data.session) {
        return null;
      }
      // Stored session is only a hint; verify with Auth before opening protected UI.
      const verified = await client.auth.getUser();
      if (verified.error || !verified.data.user) {
        throw authError(verified.error);
      }
      return {
        id: verified.data.user.id,
        email: verified.data.user.email ?? "",
        expiresAt: session.data.session.expires_at ?? 0,
      };
    },
    async signIn(input) {
      const { error } = await client.auth.signInWithPassword(input);
      if (error) {
        throw authError(error);
      }
    },
    async signOut() {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) {
        throw new AuthFailure("sign-out-unconfirmed");
      }
    },
    subscribe(callback) {
      const { data } = client.auth.onAuthStateChange((event) => {
        if (event !== "INITIAL_SESSION") {
          callback(event === "SIGNED_OUT");
        }
      });
      return () => data.subscription.unsubscribe();
    },
  };
}
