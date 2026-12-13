import type { ChainedCommands, Editor } from "@tiptap/core";
import { useEffect, useState } from "react";

const choices: { label: string; apply: (chain: ChainedCommands) => ChainedCommands }[] = [
  { label: "段落", apply: (chain) => chain.setParagraph() },
  { label: "一級標題 H1", apply: (chain) => chain.setHeading({ level: 1 }) },
  { label: "二級標題 H2", apply: (chain) => chain.setHeading({ level: 2 }) },
  { label: "三級標題 H3", apply: (chain) => chain.setHeading({ level: 3 }) },
  { label: "項目清單", apply: (chain) => chain.toggleBulletList() },
  { label: "編號清單", apply: (chain) => chain.toggleOrderedList() },
  { label: "勾選清單", apply: (chain) => chain.toggleTaskList() },
];

export function SlashMenu({ editor, position }: { editor: Editor; position: number }) {
  const [active, setActive] = useState(0);
  const cursor = editor.view.coordsAtPos(position);
  function choose(index?: number) {
    const { selection, doc } = editor.state;
    if (
      !selection.empty ||
      selection.from !== position ||
      doc.textBetween(position - 1, position) !== "/"
    ) {
      return;
    }
    const chain = editor
      .chain()
      .focus()
      .deleteRange({ from: position - 1, to: position });
    if (index === undefined) {
      chain.run();
      return;
    }
    const choice = choices[index];
    if (choice) {
      choice
        .apply(
          editor.isActive("listItem") || editor.isActive("taskItem") ? chain.clearNodes() : chain,
        )
        .run();
    }
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.isComposing) {
        return;
      }
      switch (event.key) {
        case "Escape":
          choose();
          break;
        case "Enter":
          choose(active);
          break;
        case "ArrowDown":
          setActive((active + 1) % choices.length);
          break;
        case "ArrowUp":
          setActive((active + choices.length - 1) % choices.length);
          break;
        default:
          return;
      }
      event.preventDefault();
      event.stopPropagation();
    }
    const element = editor.view.dom;
    element.addEventListener("keydown", keydown, true);
    return () => element.removeEventListener("keydown", keydown, true);
  });

  return (
    <div
      role="menu"
      aria-label="插入區塊"
      className="fixed z-40 max-h-[45vh] w-44 overflow-auto rounded-lg border border-stone-200 bg-white p-1 text-sm shadow-lg"
      style={{
        left: Math.max(4, Math.min(cursor.left, window.innerWidth - 184)),
        ...(cursor.bottom < window.innerHeight / 2 || cursor.bottom + 280 < window.innerHeight
          ? { top: cursor.bottom + 4 }
          : { bottom: window.innerHeight - cursor.top + 4 }),
      }}
      onMouseDown={(event) => event.preventDefault()}
    >
      {choices.map(({ label }, index) => (
        <button
          type="button"
          role="menuitem"
          key={label}
          tabIndex={-1}
          className="block w-full rounded-md px-3 py-2 text-left aria-current:bg-emerald-100 aria-current:text-emerald-900"
          aria-current={active === index}
          onMouseMove={() => setActive(index)}
          ref={active === index ? reveal : undefined}
          onClick={() => choose(index)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function reveal(node: HTMLButtonElement | null) {
  node?.scrollIntoView({ block: "nearest" });
}
