import Heading from "@tiptap/extension-heading";
import { ListKit } from "@tiptap/extension-list";
import { UndoRedo } from "@tiptap/extensions";

export const blockExtensions = [
  Heading.configure({ levels: [1, 2, 3] }),
  ListKit.configure({
    bulletList: { HTMLAttributes: { class: "list-disc pl-6" } },
    orderedList: { HTMLAttributes: { class: "list-decimal pl-6" } },
    taskItem: {
      HTMLAttributes: { class: "flex items-start gap-2 [&_input]:accent-emerald-700" },
      a11y: { checkboxLabel: (node) => node.textContent || "空白勾選項目" },
    },
  }),
  UndoRedo,
];
