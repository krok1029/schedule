import { NoteConflict, type TopicNotes } from "@schedule/application";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const note = z.object({
  document: z.looseObject({ type: z.literal("doc"), content: z.array(z.unknown()) }),
  version: z.int().positive(),
});

export function supabaseNotes(client: SupabaseClient): TopicNotes {
  return {
    async load(topicId) {
      const { data, error } = await client
        .from("topic_notes")
        .select("document,version")
        .eq("topic_id", topicId)
        .maybeSingle();
      const result = note.nullable().safeParse(data);
      if (error || !result.success) {
        throw new Error("note-read-failed");
      }
      return result.data;
    },

    async save(topicId, document, expectedVersion) {
      const { data, error } = await client.rpc("save_topic_note", {
        p_topic_id: topicId,
        p_document: document,
        p_expected_version: expectedVersion,
      });
      if (error?.message === "note_conflict") {
        throw new NoteConflict();
      }
      if (error || data !== expectedVersion + 1) {
        throw new Error("note-save-failed");
      }
      return data;
    },
  };
}
