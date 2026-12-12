import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { useNotes } from "../application-context";

export function useTopicNote(ownerId: string, topicId: string) {
  const notes = useNotes();
  return useQuery({
    queryKey: ["note", ownerId, topicId],
    queryFn: () => notes.load(topicId),
    gcTime: 0,
    staleTime: Infinity,
    // Rapid switches can remount before the previous query gets garbage-collected.
    refetchOnMount: "always",
    networkMode: "always",
  });
}

export function useNoteDraft(topicId: string, initialVersion: number) {
  const notes = useNotes();
  const version = useRef(initialVersion);
  const draft = useRef<unknown>(null);
  const saving = useRef(false);
  const [status, setStatus] = useState<"idle" | "dirty" | "saving" | "saved" | "failed">("idle");
  const timer = useRef<number | undefined>(undefined);
  function cancelTimer() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }
  useEffect(() => {
    return () => {
      cancelTimer();
      draft.current = null;
    };
  }, []);

  function change(document: unknown) {
    cancelTimer();
    timer.current = window.setTimeout(() => void save(), 1000);
    draft.current = document;
    if (!saving.current) {
      setStatus("dirty");
    }
  }
  async function save() {
    cancelTimer();
    if (saving.current || !draft.current) {
      return;
    }
    const snapshot = draft.current;
    saving.current = true;
    setStatus("saving");
    try {
      version.current = await notes.save(topicId, snapshot, version.current);
    } catch {
      cancelTimer();
      setStatus("failed");
      return;
    } finally {
      saving.current = false;
    }

    if (snapshot === draft.current) {
      setStatus("saved");
    } else if (timer.current !== undefined) {
      setStatus("dirty");
    } else if (draft.current) {
      // The newer draft's debounce elapsed during this write. Use the confirmed version.
      await save();
    }
  }
  return { status, change, save };
}
