import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";

import { useNotes } from "../application-context";
import { LocalDrafts } from "./local-drafts";

export const DraftContext = createContext<LocalDrafts | null>(null);

export function useLocalDrafts() {
  const drafts = useContext(DraftContext);
  if (!drafts) {
    throw new Error("DraftGuard is required");
  }
  return drafts;
}

export function useGuardedSignOut(ownerId: string, signOut: () => Promise<void>) {
  const notes = useNotes();
  const [drafts] = useState(() => new LocalDrafts(ownerId));
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const mounted = useRef(true);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  function request() {
    if (!drafts.ids().length) {
      void signOut();
      return;
    }
    setFailed(false);
    for (const editor of drafts.editors.values()) {
      editor.pause();
    }
    dialog.current?.showModal();
  }
  async function retry() {
    if (!navigator.onLine) {
      setFailed(true);
      return;
    }
    setPending(true);
    setFailed(false);
    await Promise.allSettled(
      drafts.ids().map(async (topicId) => {
        const editor = drafts.editors.get(topicId);
        if (editor) {
          await editor.save();
          return;
        }
        // A restored account can have drafts whose topics haven't been opened yet.
        const snapshot = drafts.get(topicId);
        if (snapshot) {
          await notes.save(topicId, snapshot.document, snapshot.version);
          drafts.clear(topicId, snapshot.document);
        }
      }),
    );
    if (!mounted.current) {
      return;
    }
    setPending(false);
    if (drafts.ids().length) {
      setFailed(true);
      return;
    }
    await signOut();
  }
  function discard() {
    for (const id of drafts.ids()) {
      drafts.clear(id, drafts.get(id)?.document);
    }
    void signOut();
  }
  return { drafts, dialog, request, retry, discard, pending, failed };
}
