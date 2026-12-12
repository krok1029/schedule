import { NoteConflict } from "@schedule/application";
import { supabaseNotes } from "@schedule/infrastructure";
import { createClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";

const document = { type: "doc", content: [{ type: "paragraph", attrs: { id: "stable" } }] };

function notesWithResponse(body: unknown, status = 200) {
  return supabaseNotes(
    createClient("https://example.invalid", "test", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: async () => Response.json(body, { status }) },
    }),
  );
}

it("distinguishes an empty note from unreadable or malformed content", async () => {
  const saved = { document, version: 1 };
  await expect(notesWithResponse([saved]).load("topic")).resolves.toEqual(saved);
  await expect(notesWithResponse([]).load("topic")).resolves.toBeNull();
  await expect(notesWithResponse([{ version: 1 }]).load("topic")).rejects.toThrow(
    "note-read-failed",
  );
  await expect(notesWithResponse({ message: "denied" }, 403).load("topic")).rejects.toThrow(
    "note-read-failed",
  );
});

it("requires the next version and distinguishes stale writes from other failures", async () => {
  const save = (response: unknown, status?: number) =>
    notesWithResponse(response, status).save("topic", document, 2);
  await expect(save(3)).resolves.toBe(3);
  await expect(save(2)).rejects.toThrow("note-save-failed");
  await expect(save({ message: "denied" }, 403)).rejects.toThrow("note-save-failed");
  await expect(save({ message: "note_conflict" }, 400)).rejects.toThrow(NoteConflict);
});
