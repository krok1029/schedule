import type {
  TopicReader,
  TopicCreator,
  TopicRenamer,
  TopicDetailReader,
} from "@schedule/application";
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

const created = z.union([rows.element, z.object({ problem: z.literal("duplicate") })]);
export function supabaseCreateTopic(client: SupabaseClient): TopicCreator {
  return async (ownerId, name) => {
    const { data, error } = await client.functions.invoke("create-topic", {
      body: { ownerId, name },
    });
    const result = created.safeParse(data);
    if (error || !result.success) {
      throw new Error("topic-create-failed");
    }
    if ("problem" in result.data) {
      const lookup = await client.rpc("existing_topic_id", { candidate: name });
      const existing = z.uuid().safeParse(lookup.data);
      if (lookup.error || !existing.success) {
        throw new Error("topic-lookup-failed");
      }
      return { problem: "duplicate", existingId: existing.data };
    }
    return result.data;
  };
}

export function supabaseTopicDetail(client: SupabaseClient): TopicDetailReader {
  return async (ownerId, id) => {
    const { data, error } = await client
      .from("topics")
      .select("id,name")
      .eq("owner_id", ownerId)
      .eq("id", id)
      .single();
    if (error) {
      throw new Error("topic-detail-failed");
    }
    return rows.element.parse(data);
  };
}

export function supabaseRenameTopic(client: SupabaseClient): TopicRenamer {
  return async (ownerId, topicId, name) => {
    const { data, error } = await client.functions.invoke("rename-topic", {
      body: { ownerId, topicId, name },
    });
    const result = created.safeParse(data);
    if (error || !result.success || ("id" in result.data && result.data.id !== topicId)) {
      throw new Error("topic-rename-failed");
    }
    return result.data;
  };
}
