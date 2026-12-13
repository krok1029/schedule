import { NoteConflict } from "@schedule/application";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { useNotes } from "../application-context";
import { noteDocument } from "./note-document";
import { useLocalDrafts } from "./use-guarded-sign-out";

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
  const drafts = useLocalDrafts();
  const [recovery] = useState(() => drafts.get(topicId));
  const [persistent, setPersistent] = useState(true);
  const [online, setOnline] = useState(navigator.onLine);
  const manual = useRef(!!recovery);
  const paused = useRef(false);
  const version = useRef(recovery?.version ?? initialVersion);
  const draft = useRef<unknown>(recovery?.document ?? null);
  const saving = useRef<Promise<void> | null>(null);
  const [status, setStatus] = useState<
    "idle" | "dirty" | "saving" | "saved" | "failed" | "conflict" | "recover" | "manual"
  >(recovery ? "recover" : "idle");
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [replacement, setReplacement] = useState<Revision | null>(null);
  const blocked = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  function cancelTimer() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }
  function restore() {
    if (recovery) {
      setReplacement(recovery);
      setStatus("manual");
    }
  }
  function discard() {
    drafts.clear(topicId, draft.current);
    draft.current = null;
    version.current = initialVersion;
    manual.current = false;
    setStatus("idle");
  }
  useLayoutEffect(() => {
    drafts.editors.set(topicId, {
      save: () => save(),
      pause() {
        if (draft.current) {
          paused.current = true;
          cancelTimer();
          setStatus((current) => (current === "dirty" ? "manual" : current));
        }
      },
    });
    return () => {
      drafts.editors.delete(topicId);
    };
  });
  useEffect(() => {
    function changed() {
      setOnline(navigator.onLine);
      if (!navigator.onLine && draft.current) {
        cancelTimer();
        manual.current = true;
        setStatus((current) => (current === "dirty" || current === "failed" ? "manual" : current));
      }
    }
    window.addEventListener("online", changed);
    window.addEventListener("offline", changed);
    return () => {
      window.removeEventListener("online", changed);
      window.removeEventListener("offline", changed);
    };
  }, []);
  useEffect(() => {
    if (recovery) {
      draft.current = recovery.document;
    }
    return () => {
      cancelTimer();
      draft.current = null;
    };
  }, [recovery]);

  function change(document: unknown) {
    cancelTimer();
    // Editing after cancelling sign-out can resume the normal debounce.
    // A disconnected or failed draft still requires explicit retry.
    paused.current = false;
    draft.current = document;
    setPersistent(drafts.put(topicId, document, version.current));
    if (blocked.current) {
      setConflict((current) => current && { ...current, local: document });
      return;
    }
    if (manual.current || !navigator.onLine) {
      manual.current = true;
      if (!saving.current) {
        setStatus("manual");
      }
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

    if (!draft.current || (blocked.current && !choice) || !navigator.onLine) {
      return;
    }
    paused.current = false;
    manual.current = false;
    if (saving.current) {
      return saving.current;
    }
    const request = writeUntilCurrent(choice);
    saving.current = request;
    try {
      await request;
    } finally {
      saving.current = null;
    }
  }

  // Joining a save (including from sign-out) waits for any newer edit that
  // also became due while the first request was in flight.
  async function writeUntilCurrent(choice?: "local" | "remote") {
    await write(choice);
    while (
      draft.current &&
      navigator.onLine &&
      !blocked.current &&
      !manual.current &&
      !paused.current &&
      timer.current === undefined &&
      drafts.get(topicId)
    ) {
      await write();
    }
  }

  async function write(choice?: "local" | "remote") {
    const snapshot = draft.current;
    if (status === "recover" && recovery) {
      setReplacement(recovery);
    }
    setStatus("saving");
    try {
      if (choice === "remote" && conflict) {
        const latest = await readRemote();
        if (latest.version !== conflict.remote.version || snapshot !== draft.current) {
          compare(latest);
          return;
        }
        version.current = latest.version;
        drafts.clear(topicId, snapshot);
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
      manual.current = true;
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
    }

    if (snapshot === draft.current) {
      drafts.clear(topicId, snapshot);
      draft.current = null;
      setPersistent(true);
      setStatus("saved");
    } else if (draft.current && drafts.get(topicId)) {
      // Preserve the confirmed base for a newer edit, even if it was made offline.
      setPersistent(drafts.put(topicId, draft.current, version.current));
      setStatus(manual.current || paused.current ? "manual" : "dirty");
    }
  }
  return { status, change, save, conflict, replacement, restore, discard, online, persistent };
}
