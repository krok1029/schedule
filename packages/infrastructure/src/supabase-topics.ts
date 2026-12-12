import type { TopicReader } from "@schedule/application";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const rows = z.array(z.object({ id: z.uuid(), name: z.string() }));

export function supabaseTopics(client: SupabaseClient): TopicReader {
  return async (ownerId) => {
    const topics = [];
    const size = 500;
    for (let offset = 0; ; offset += size) {
      const { data, error } = await client
        .from("topics")
        .select("id,name")
        .eq("owner_id", ownerId)
        .order("created_at")
        .order("id")
        .range(offset, offset + size - 1);
      if (error) {
        throw new Error("topic-read-failed");
      }
      topics.push(...rows.parse(data));
      if (topics.length - offset < size) {
        return topics;
      }
    }
  };
}
