import { AuthSession } from "@schedule/application";
import { createAuthClient, supabaseAuth, systemClock } from "@schedule/infrastructure";

export function createWebApplication(
  config: { url: unknown; key: unknown },
  clearAccountCache: () => void,
) {
  const client = createAuthClient(config.url, config.key);
  return {
    auth: client ? new AuthSession(supabaseAuth(client), clearAccountCache, systemClock) : null,
  };
}
