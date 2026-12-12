import { AuthSession } from "@schedule/application";
import {
  createAuthClient,
  supabaseAuth,
  supabaseNotes,
  supabaseTopics,
  supabaseTopicDetail,
  supabaseRenameTopic,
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
    notes: supabaseNotes(client),
    topics: supabaseTopics(client),
    topicDetail: supabaseTopicDetail(client),
    createTopic: supabaseCreateTopic(client),
    renameTopic: supabaseRenameTopic(client),
    auth: new AuthSession(supabaseAuth(client), clearAccountCache, systemClock),
  };
}
