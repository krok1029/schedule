import type { JSONContent } from "@tiptap/core";
import Document from "@tiptap/extension-document";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import UniqueID from "@tiptap/extension-unique-id";
import { Placeholder } from "@tiptap/extensions";
import { closeHistory } from "@tiptap/pm/history";
import { EditorContent, useEditor } from "@tiptap/react";
import { useState } from "react";

import { blockExtensions } from "./block-extensions";
import { BlockToolbar } from "./BlockToolbar";
import { FormatMenu } from "./FormatMenu";
import { noteDocument } from "./note-document";
import { inlineFormatting } from "./note-format";
import { cleanPaste } from "./note-paste";
import { SlashMenu } from "./SlashMenu";

export const extensions = [
  Document,
  Paragraph,
  Text,
  ...blockExtensions,
  UniqueID.configure({ types: "all" }),
  Placeholder.configure({ placeholder: "點一下，開始寫筆記…" }),
  ...inlineFormatting,
];

type NoteEditorProps = {
  initialDocument: unknown;
  onChange: (document: unknown) => void;
};

export function NoteEditor({ initialDocument, onChange }: NoteEditorProps) {
  // Only seed the editor once. A save response must not replace newer input or the selection.
  const [initial] = useState(() =>
    noteDocument.safeParse(
      initialDocument === null
        ? {
            type: "doc",
            content: [{ type: "paragraph", attrs: { id: crypto.randomUUID() } }],
          }
        : initialDocument,
    ),
  );

  if (!initial.success) {
    return <p role="alert">無法開啟這份筆記，原始內容已保留。</p>;
  }

  return <EditableNote content={initial.data} onChange={onChange} />;
}

function EditableNote({
  content,
  onChange,
}: {
  content: JSONContent;
  onChange: NoteEditorProps["onChange"];
}) {
  const [slash, setSlash] = useState<number | null>(null);
  const editor = useEditor({
    extensions,
    enableInputRules: ["heading", "bulletList"],
    onSelectionUpdate: () => setSlash(null),
    onBlur: () => setSlash(null),
    content,
    onUpdate: ({ editor }) => onChange(editor.getJSON()),
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-label": "主題筆記",
        "aria-multiline": "true",
        class: "min-h-60 rounded-lg py-3 leading-7 wrap-anywhere focus-visible:outline-emerald-700",
      },
      handleTextInput(view, from, to, text) {
        if (text !== "/" || from !== to || view.composing) {
          return false;
        }
        view.dispatch(closeHistory(view.state.tr.insertText(text, from, to)).scrollIntoView());
        setSlash(view.state.selection.from);
        return true;
      },
      handleDOMEvents: {
        click(view, event) {
          // Undoing a check should leave the newly created list in place.
          if (event.target instanceof HTMLInputElement && event.target.type === "checkbox") {
            view.dispatch(closeHistory(view.state.tr));
          }
          return false;
        },
        paste(view, event) {
          event.preventDefault();
          const html = event.clipboardData?.getData("text/html");
          if (html) {
            const cleaned = cleanPaste(html);
            if (cleaned) {
              view.pasteHTML(cleaned, event);
            }
            return true;
          }
          const value = event.clipboardData?.getData("text/plain");
          if (value) {
            view.pasteText(value, event);
          }
          return true;
        },
        drop(_view, event) {
          event.preventDefault();
          return true;
        },
      },
    },
  });
  return (
    <>
      {editor && slash !== null && <SlashMenu editor={editor} position={slash} />}
      {editor && <FormatMenu editor={editor} />}
      {editor && <BlockToolbar editor={editor} />}
      <EditorContent
        editor={editor}
        className="[&_.is-editor-empty]:before:pointer-events-none [&_.is-editor-empty]:before:float-left [&_.is-editor-empty]:before:h-0 [&_.is-editor-empty]:before:text-stone-500 [&_.is-editor-empty]:before:content-[attr(data-placeholder)] [&_:is(h1,h2,h3)]:my-3 [&_:is(h1,h2,h3)]:font-semibold [&_h1]:text-3xl [&_h2]:text-2xl [&_h3]:text-xl"
      />
    </>
  );
}
