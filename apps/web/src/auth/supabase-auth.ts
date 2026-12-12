import { createClient, type SupabaseClient, type AuthError } from "@supabase/supabase-js";
import { z } from "zod";

import type { AuthGateway } from "./auth-store";
import { isPublicKey } from "./public-key";

export const loginInput = z.object({
  email: z.email("請輸入有效的 Email。").trim(),
  password: z.string().min(1, "請輸入密碼。"),
});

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
    return new Error("Email 或密碼不正確，請再試一次。");
  }
  if (error?.status === 429) {
    return new Error("嘗試次數過多，請稍後再試。");
  }
  if (error?.status === 401 || error?.status === 403 || error?.code === "refresh_token_not_found") {
    return new Error("登入已失效，請重新登入。");
  }
  return new Error("目前無法連線或驗證登入，請檢查網路後重試。");
}

export function supabaseAuth(client: SupabaseClient): AuthGateway {
  return {
    async current() {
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
    async signIn(email, password) {
      const input = loginInput.safeParse({ email, password });
      if (!input.success) {
        throw new Error(input.error.issues[0]?.message ?? "請檢查登入資料。");
      }
      const { error } = await client.auth.signInWithPassword(input.data);
      if (error) {
        throw authError(error);
      }
    },
    async signOut() {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) {
        throw new Error("已關閉此頁面的存取；伺服器登出未確認，請檢查網路後重試。");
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
