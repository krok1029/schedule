import { ConflictPanel } from "./ConflictPanel";
import { NoteEditor } from "./NoteEditor";
import { useNoteDraft, useTopicNote } from "./use-topic-note";

export function TopicNote({ ownerId, topicId }: { ownerId: string; topicId: string }) {
  const query = useTopicNote(ownerId, topicId);
  if (query.isError) {
    return (
      <div role="alert">
        無法載入筆記{" "}
        <button type="button" disabled={query.isFetching} onClick={() => void query.refetch()}>
          重試載入筆記
        </button>
      </div>
    );
  }
  if (query.isPending) {
    return <p>正在載入筆記…</p>;
  }
  return (
    <Draft
      topicId={topicId}
      initialDocument={query.data?.document ?? null}
      version={query.data?.version ?? 0}
    />
  );
}

function Draft({
  topicId,
  initialDocument,
  version,
}: {
  topicId: string;
  initialDocument: unknown;
  version: number;
}) {
  const { status, change, save, conflict, replacement } = useNoteDraft(topicId, version);
  return (
    <section aria-label="筆記" className="mt-3 w-full min-w-0 text-left">
      <div className="mb-3 flex items-center justify-end gap-3 text-sm">
        <span aria-live="polite">
          {
            {
              idle: "",
              dirty: "尚未儲存",
              saving: "儲存中…",
              saved: "已儲存",
              failed: "儲存失敗",
              conflict: "版本衝突",
            }[status]
          }
        </span>
        {!conflict && (
          <button
            type="button"
            className="rounded-lg bg-emerald-800 px-3 py-2 text-white disabled:opacity-50"
            disabled={status !== "dirty" && status !== "failed"}
            onClick={() => void save()}
          >
            {status === "failed" ? "重試儲存" : "儲存筆記"}
          </button>
        )}
      </div>
      {conflict && (
        <ConflictPanel conflict={conflict} pending={status === "saving"} choose={save} />
      )}
      <div inert={!!conflict && status === "saving"}>
        <NoteEditor
          key={replacement?.version ?? 0}
          initialDocument={replacement?.document ?? initialDocument}
          onChange={change}
        />
      </div>
    </section>
  );
}
