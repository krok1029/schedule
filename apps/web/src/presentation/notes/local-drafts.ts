import { z } from "zod";

import { noteDocument } from "./note-document";

const storedDraft = z.strictObject({
  version: z.int().nonnegative(),
  document: noteDocument,
  stamp: z.uuid(),
});

type Snapshot = { version: number; document: unknown; stamp: string };
type DraftStorage = Pick<Storage, "key" | "length" | "getItem" | "setItem" | "removeItem">;

export class LocalDrafts {
  private readonly prefix: string;
  private readonly snapshots = new Map<string, Snapshot>();
  private readonly storage?: DraftStorage;
  readonly editors = new Map<string, { pause: () => void; save: () => Promise<void> }>();
  constructor(ownerId: string, getStorage: () => DraftStorage = () => window.localStorage) {
    this.prefix = "schedule:note:" + ownerId + ":";
    try {
      this.storage = getStorage();
      for (let index = 0; index < this.storage.length; index++) {
        const key = this.storage.key(index);
        if (!key?.startsWith(this.prefix)) {
          continue;
        }
        const topicId = key.slice(this.prefix.length);
        if (!z.uuid().safeParse(topicId).success) {
          continue;
        }
        const value = this.storage.getItem(key);
        if (!value) {
          continue;
        }
        try {
          const result = storedDraft.safeParse(JSON.parse(value));
          if (result.success) {
            this.snapshots.set(topicId, result.data);
          }
        } catch {
          // Ignore malformed browser data without affecting other topics.
        }
      }
    } catch {
      // Private browsing or a browser policy can disable storage. Keep live drafts.
    }
  }

  get(topicId: string) {
    return this.snapshots.get(topicId);
  }
  ids() {
    return [...this.snapshots.keys()];
  }

  put(topicId: string, document: unknown, version: number) {
    const snapshot = { document, version, stamp: crypto.randomUUID() };
    this.snapshots.set(topicId, snapshot);
    try {
      if (!this.storage) {
        return false;
      }
      this.storage.setItem(this.prefix + topicId, JSON.stringify(snapshot));
      return true;
    } catch {
      return false;
    }
  }

  clear(topicId: string, document: unknown) {
    const snapshot = this.snapshots.get(topicId);
    if (!snapshot || snapshot.document !== document) {
      return;
    }
    this.snapshots.delete(topicId);
    const key = this.prefix + topicId;
    try {
      const stored = this.storage?.getItem(key);
      // A late response must not erase a newer edit made in another tab.
      if (stored && JSON.parse(stored)?.stamp === snapshot.stamp) {
        this.storage?.removeItem(key);
      }
    } catch {
      // Storage may have become unavailable after the draft was written.
    }
  }
}
