import { useCallback, useLayoutEffect, useState } from "react";

import { ConflictPanel } from "./ConflictPanel";
import { NoteEditor } from "./NoteEditor";
import { useNoteDraft, useTopicNote } from "./use-topic-note";

type DraftIdentity = {
  topicId: string;
  backgroundName: string | null;
  track: (topicId: string, pending: boolean) => void;
};

export function TopicNotes({
  ownerId,
  active,
  topics,
}: {
  ownerId: string;
  active: string;
  topics: readonly { id: string; name: string }[];
}) {
  const [pending, setPending] = useState<string[]>([]);
  const track = useCallback((id: string, keep: boolean) => {
    setPending((ids) => {
      if (ids.includes(id) === keep) {
        return ids;
      }
      return keep ? [...ids, id] : ids.filter((value) => value !== id);
    });
  }, []);

  // Keep only editors with unfinished work mounted alongside the active one.
  return [...pending.filter((id) => id !== active), active].map((id) => (
    <TopicNote
      key={id}
      ownerId={ownerId}
      topicId={id}
      backgroundName={id === active ? null : (topics.find((topic) => topic.id === id)?.name ?? id)}
      track={track}
    />
  ));
}

function TopicNote({ ownerId, topicId, ...identity }: DraftIdentity & { ownerId: string }) {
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
  if (query.isPending || !query.isFetchedAfterMount) {
    return <p>正在載入筆記…</p>;
  }
  return (
    <Draft
      {...identity}
      topicId={topicId}
      initialDocument={query.data?.document ?? null}
      version={query.data?.version ?? 0}
    />
  );
}

function Draft({
  topicId,
  backgroundName,
  track,
  initialDocument,
  version,
}: DraftIdentity & {
  initialDocument: unknown;
  version: number;
}) {
  const { status, change, save, conflict, replacement, restore, discard, online, persistent } =
    useNoteDraft(topicId, version);
  const pending = status !== "idle" && status !== "saved";
  useLayoutEffect(() => {
    track(topicId, pending);
  }, [track, topicId, pending]);

  if (status === "recover") {
    return backgroundName === null ? (
      <div className="my-4 rounded-lg bg-amber-50 p-4">
        <p>這個主題有未儲存的本機草稿。要復原嗎？</p>
        <button type="button" className="mt-3 mr-4 underline" onClick={restore}>
          復原草稿
        </button>
        <button type="button" className="underline" onClick={discard}>
          捨棄草稿
        </button>
      </div>
    ) : null;
  }
  return (
    <>
      {backgroundName !== null && (status === "failed" || status === "manual") && (
        <div
          role="alert"
          className="mb-3 w-full rounded-lg bg-red-50 p-3 text-sm break-all text-red-800"
        >
          「{backgroundName}」
          {status === "failed"
            ? "筆記儲存失敗"
            : online
              ? "筆記尚未儲存，請手動重試"
              : "離線編輯中"}
          <button
            type="button"
            className="ml-2 underline"
            disabled={!online}
            aria-label={`重試儲存「${backgroundName}」`}
            onClick={() => void save()}
          >
            重試儲存
          </button>
        </div>
      )}
      {backgroundName !== null && status === "conflict" && (
        <p
          role="alert"
          className="mb-3 rounded-lg bg-amber-50 p-3 text-sm break-all text-amber-900"
        >
          「{backgroundName}」筆記版本衝突，請開啟該主題比較版本。
        </p>
      )}
      <section
        hidden={backgroundName !== null}
        aria-label="筆記"
        className="mt-3 w-full min-w-0 text-left"
      >
        {!persistent && pending && (
          <p role="alert" className="text-red-700">
            瀏覽器無法保存本機草稿，請勿關閉或重新整理。
          </p>
        )}
        {!online && <p role="status">已離線，可繼續編輯。連線後請手動重試。</p>}
        <div className="mb-3 flex items-center justify-end gap-3 text-sm">
          <span aria-live="polite">
            {
              {
                idle: "",
                manual: online ? "草稿尚未儲存，請手動重試" : "尚未儲存",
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
              disabled={
                !online || (status !== "dirty" && status !== "failed" && status !== "manual")
              }
              onClick={() => void save()}
            >
              {status === "failed" || status === "manual" ? "重試儲存" : "儲存筆記"}
            </button>
          )}
        </div>
        {conflict && (
          <ConflictPanel conflict={conflict} pending={status === "saving"} choose={save} />
        )}
        <div inert={!!conflict && status === "saving"}>
          <NoteEditor
            key={replacement?.version ?? "initial"}
            initialDocument={replacement?.document ?? initialDocument}
            onChange={change}
          />
        </div>
      </section>
    </>
  );
}
