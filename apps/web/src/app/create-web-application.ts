import { AuthSession } from "@schedule/application";
import {
  createAuthClient,
  supabaseAuth,
  supabaseTopics,
  systemClock,
} from "@schedule/infrastructure";

export function createWebApplication(
  config: { url: unknown; key: unknown },
  clearAccountCache: () => void,
) {
  const client = createAuthClient(config.url, config.key);
  return {
    topics: client ? supabaseTopics(client) : null,
    auth: client ? new AuthSession(supabaseAuth(client), clearAccountCache, systemClock) : null,
  };
}
