import { useEditorState, type Editor } from "@tiptap/react";

const levels = [1, 2, 3] as const;
const lists = [
  { type: "bulletList", label: "項目清單", command: "toggleBulletList" },
  { type: "orderedList", label: "編號清單", command: "toggleOrderedList" },
  { type: "taskList", label: "勾選清單", command: "toggleTaskList" },
] as const;

export function BlockToolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      heading: editor.getAttributes("heading").level,
      list: lists.find(({ type }) => editor.isActive(type))?.type,
      undo: editor.can().undo(),
      redo: editor.can().redo(),
    }),
  });
  return (
    <div
      role="group"
      aria-label="筆記格式"
      className="flex flex-wrap gap-1 text-sm text-stone-700 [&_button]:rounded-md [&_button]:px-2 [&_button]:py-1 [&_button]:hover:bg-stone-100 [&_button]:disabled:opacity-40 [&_button]:aria-pressed:bg-emerald-100 [&_button]:aria-pressed:text-emerald-900"
      onMouseDown={(event) => event.preventDefault()}
    >
      {levels.map((level) => (
        <button
          key={level}
          type="button"
          aria-pressed={state.heading === level}
          onClick={() => editor.chain().focus().toggleHeading({ level }).run()}
        >
          H{level}
        </button>
      ))}
      {lists.map(({ type, label, command }) => (
        <button
          key={type}
          type="button"
          aria-pressed={state.list === type}
          onClick={() => editor.chain().focus()[command]().run()}
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        disabled={!state.undo}
        onClick={() => editor.chain().focus().undo().run()}
      >
        復原
      </button>
      <button
        type="button"
        disabled={!state.redo}
        onClick={() => editor.chain().focus().redo().run()}
      >
        重做
      </button>
    </div>
  );
}
