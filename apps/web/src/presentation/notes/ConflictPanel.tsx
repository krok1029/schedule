import { EditorContent, useEditor } from "@tiptap/react";
import { useMemo, useState } from "react";

import { noteDocument } from "./note-document";
import { extensions } from "./NoteEditor";
import type { Conflict } from "./use-topic-note";

export function ConflictPanel({
  conflict,
  pending,
  choose,
}: {
  conflict: Conflict;
  pending: boolean;
  choose: (choice: "local" | "remote") => Promise<void>;
}) {
  const [collapsed, setCollapsed] = useState(false);
  if (collapsed) {
    return (
      <button
        type="button"
        className="text-emerald-800 underline"
        onClick={() => setCollapsed(false)}
      >
        比較版本
      </button>
    );
  }
  return (
    <section aria-label="比較版本" className="rounded-lg border border-amber-300 bg-amber-50 p-3">
      <p role="alert">{conflict.message}</p>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Preview label="本機草稿" document={conflict.local} />
        <Preview
          label={"伺服器版本 " + conflict.remote.version}
          document={conflict.remote.document}
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-sm [&_button]:rounded-lg [&_button]:border [&_button]:bg-white [&_button]:px-3 [&_button]:py-2">
        <button type="button" disabled={pending} onClick={() => void choose("local")}>
          保留本機草稿
        </button>
        <button type="button" disabled={pending} onClick={() => void choose("remote")}>
          採用伺服器版本
        </button>
        <button type="button" disabled={pending} onClick={() => setCollapsed(true)}>
          取消
        </button>
      </div>
    </section>
  );
}

function Preview({ label, document }: { label: string; document: unknown }) {
  const parsed = useMemo(() => noteDocument.safeParse(document), [document]);
  const editor = useEditor(
    {
      extensions,
      editable: false,
      content: parsed.data ?? null,
      editorProps: { attributes: { role: "document", "aria-label": label } },
    },
    [document],
  );
  return (
    <div className="min-w-0">
      <h3 className="text-sm font-semibold">{label}</h3>
      {parsed.success ? (
        <EditorContent
          editor={editor}
          className="mt-1 max-h-60 overflow-auto rounded bg-white p-3 wrap-anywhere [&_h1]:text-2xl [&_h2]:text-xl [&_h3]:text-lg"
        />
      ) : (
        <p role="alert">無法顯示這份筆記。</p>
      )}
    </div>
  );
}
