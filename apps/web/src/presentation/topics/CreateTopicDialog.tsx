import { useEffect, useRef } from "react";

import { useCreateTopic } from "./use-create-topic";

export function CreateTopicDialog({
  ownerId,
  onClose,
  onOpenTopic,
}: {
  ownerId: string;
  onClose: () => void;
  onOpenTopic: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useCreateTopic(ownerId, onOpenTopic);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="create-title"
      className="m-auto w-96 max-w-[92vw] rounded-2xl p-6 backdrop:bg-stone-950/40"
      onCancel={(event) => {
        event.preventDefault();
        if (!form.pending) {
          onClose();
        }
      }}
    >
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          form.submit();
        }}
      >
        <h2 id="create-title" className="text-xl font-semibold">
          新增主題
        </h2>
        <label htmlFor="topic-name">主題名稱</label>
        <textarea
          id="topic-name"
          rows={1}
          className="rounded-lg border p-3"
          value={form.input}
          readOnly={form.pending}
          aria-invalid={!!form.fieldError}
          aria-describedby="topic-hint"
          onBlur={form.blur}
          onChange={(e) => form.change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) {
              e.preventDefault();
              form.submit();
            }
          }}
        />
        <div id="topic-hint" className="flex justify-between text-sm">
          <span role="alert" className="text-red-700">
            {form.fieldError}
          </span>
          <span>{form.count} / 100</span>
        </div>
        {form.openExisting && (
          <button
            type="button"
            className="justify-self-start text-emerald-800 underline"
            onClick={form.openExisting}
          >
            開啟既有主題
          </button>
        )}
        {form.failed && <p role="alert">無法建立主題，請再試一次。</p>}
        <div className="flex justify-end gap-4">
          <button type="button" disabled={form.pending} onClick={onClose}>
            取消
          </button>
          <button
            className="rounded-lg bg-emerald-800 px-4 py-2 text-white"
            disabled={form.pending}
            type="submit"
          >
            {form.pending ? "建立中…" : "建立"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
