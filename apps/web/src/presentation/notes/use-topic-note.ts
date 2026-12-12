import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { useNotes } from "../application-context";

export function useTopicNote(ownerId: string, topicId: string) {
  const notes = useNotes();
  return useQuery({
    queryKey: ["note", ownerId, topicId],
    queryFn: () => notes.load(topicId),
    gcTime: 0,
    staleTime: Infinity,
    networkMode: "always",
  });
}

export function useNoteDraft(topicId: string, initialVersion: number) {
  const notes = useNotes();
  const version = useRef(initialVersion);
  const draft = useRef<unknown>(null);
  const saving = useRef(false);
  const [status, setStatus] = useState<"idle" | "dirty" | "saving" | "saved" | "failed">("idle");
  function change(document: unknown) {
    draft.current = document;
    if (!saving.current) {
      setStatus("dirty");
    }
  }
  async function save() {
    if (saving.current || !draft.current) {
      return;
    }
    const snapshot = draft.current;
    saving.current = true;
    setStatus("saving");
    try {
      version.current = await notes.save(topicId, snapshot, version.current);
      setStatus(snapshot === draft.current ? "saved" : "dirty");
    } catch {
      setStatus("failed");
    } finally {
      saving.current = false;
    }
  }
  return { status, change, save };
}
