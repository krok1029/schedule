import { AuthSession } from "@schedule/application";
import {
  createAuthClient,
  supabaseAuth,
  supabaseTopics,
  supabaseCreateTopic,
  systemClock,
} from "@schedule/infrastructure";

export function createWebApplication(
  config: { url: unknown; key: unknown },
  clearAccountCache: () => void,
) {
  const client = createAuthClient(config.url, config.key);
  if (!client) {
    return null;
  }
  return {
    topics: supabaseTopics(client),
    createTopic: supabaseCreateTopic(client),
    auth: new AuthSession(supabaseAuth(client), clearAccountCache, systemClock),
  };
}
