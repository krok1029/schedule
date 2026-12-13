import { NoteConflict } from "@schedule/application";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { useNotes } from "../application-context";
import { noteDocument } from "./note-document";

type Revision = { document: unknown; version: number };
export type Conflict = {
  local: unknown;
  remote: Revision;
  message: string;
};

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
  const [status, setStatus] = useState<
    "idle" | "dirty" | "saving" | "saved" | "failed" | "conflict"
  >("idle");
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [replacement, setReplacement] = useState<Revision | null>(null);
  const blocked = useRef(false);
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
    draft.current = document;
    if (blocked.current) {
      setConflict((current) => current && { ...current, local: document });
      return;
    }
    timer.current = window.setTimeout(() => void save(), 1000);
    if (!saving.current) {
      setStatus("dirty");
    }
  }
  async function readRemote() {
    const remote = await notes.load(topicId);
    if (!remote || !noteDocument.safeParse(remote.document).success) {
      throw new Error("unreadable-note");
    }
    return remote;
  }

  function compare(remote: Revision) {
    blocked.current = true;
    setConflict({
      local: draft.current,
      remote,
      message: conflict
        ? "伺服器版本已再次更新，請重新選擇。"
        : "其他裝置已更新這份筆記，請選擇要保留的版本。",
    });
    setStatus("conflict");
  }

  async function save(choice?: "local" | "remote") {
    cancelTimer();
    if (saving.current || !draft.current || (blocked.current && !choice)) {
      return;
    }
    const snapshot = draft.current;
    saving.current = true;
    setStatus("saving");
    try {
      if (choice === "remote" && conflict) {
        const latest = await readRemote();
        if (latest.version !== conflict.remote.version || snapshot !== draft.current) {
          compare(latest);
          return;
        }
        version.current = latest.version;
        draft.current = null;
        setReplacement(latest);
        setStatus("saved");
      } else {
        // A local override is authorized only against the revision the user saw.
        const expected = choice === "local" && conflict ? conflict.remote.version : version.current;
        version.current = await notes.save(topicId, snapshot, expected);
      }
      blocked.current = false;
      setConflict(null);
    } catch (error) {
      cancelTimer();
      if (error instanceof NoteConflict && draft.current) {
        blocked.current = true;
        try {
          compare(await readRemote());
          return;
        } catch {
          // Stay on the old base version. A manual retry must still detect conflicts.
          blocked.current = !!conflict;
        }
      }
      if (conflict) {
        setConflict({ ...conflict, local: draft.current, message: "無法確認版本，請再試一次。" });
        setStatus("conflict");
      } else {
        setStatus("failed");
      }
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
  return { status, change, save, conflict, replacement };
}
