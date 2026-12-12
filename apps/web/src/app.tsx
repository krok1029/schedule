import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

import { AuthScreen } from "./auth/auth-screen";
import { AuthStore } from "./auth/auth-store";
import { createAuthClient, supabaseAuth } from "./auth/supabase-auth";

const client = createAuthClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);

export function App() {
  const queryClient = useQueryClient();
  const store = useMemo(
    () => (client ? new AuthStore(supabaseAuth(client), () => queryClient.clear()) : null),
    [queryClient],
  );
  if (!store) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
        <h1 className="text-3xl font-semibold">Schedule 暫時無法使用</h1>
        <p role="alert" className="mt-4 text-stone-600">
          登入服務尚未就緒，請稍後再試或聯絡管理者。
        </p>
      </main>
    );
  }
  return <AuthScreen store={store} />;
}
