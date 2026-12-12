import { useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { useState } from "react";

import { safeLink } from "./note-text";

export function FormatMenu({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      from: editor.state.selection.from,
      to: editor.state.selection.to,
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      href: String(editor.getAttributes("link").href ?? ""),
    }),
  });
  return (
    <BubbleMenu editor={editor} updateDelay={50} className="z-30">
      <div
        role="toolbar"
        aria-label="文字格式"
        className="flex items-center gap-1 rounded-lg border border-stone-200 bg-white p-1 text-sm text-stone-900 shadow-lg [&_button]:rounded [&_button]:px-2 [&_button]:py-2 [&_button:hover]:bg-stone-100 [&_button[aria-pressed=true]]:bg-emerald-100"
      >
        <button
          type="button"
          aria-pressed={state.bold}
          className="font-bold"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          粗體
        </button>
        <button
          type="button"
          aria-pressed={state.italic}
          className="italic"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          斜體
        </button>
        <LinkControl key={state.from + "-" + state.to} editor={editor} href={state.href} />
      </div>
    </BubbleMenu>
  );
}

function LinkControl({ editor, href }: { editor: Editor; href: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(href);
  const [invalid, setInvalid] = useState(false);
  if (!editing) {
    return (
      <>
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            setValue(href);
            setInvalid(false);
            setEditing(true);
          }}
        >
          {href ? "修改連結" : "新增連結"}
        </button>
        {href && (
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => editor.chain().focus().extendMarkRange("link").unsetMark("link").run()}
          >
            移除連結
          </button>
        )}
      </>
    );
  }
  function close() {
    setEditing(false);
    editor.commands.focus();
  }
  return (
    <form
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          close();
        }
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const url = value.trim();
        if (!safeLink(url)) {
          setInvalid(true);
          return;
        }
        editor.chain().focus().extendMarkRange("link").setMark("link", { href: url }).run();
        setEditing(false);
      }}
    >
      <input
        autoFocus
        aria-label="連結網址"
        className="w-32 rounded border border-stone-300 p-1"
        placeholder="https://"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setInvalid(false);
        }}
      />
      <button type="submit">套用</button>
      <button type="button" onClick={close}>
        取消
      </button>
      {invalid && <p role="alert">請輸入不含帳密的 HTTP 或 HTTPS 網址。</p>}
    </form>
  );
}
