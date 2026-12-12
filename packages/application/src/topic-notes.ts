export type TopicNotes = {
  load(topicId: string): Promise<{ document: unknown; version: number } | null>;
  save(topicId: string, document: unknown, expectedVersion: number): Promise<number>;
};

export class NoteConflict extends Error {
  constructor() {
    super("note-conflict");
  }
}
