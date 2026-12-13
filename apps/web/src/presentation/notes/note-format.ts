import { Mark } from "@tiptap/core";
import Bold from "@tiptap/extension-bold";
import Italic from "@tiptap/extension-italic";

import { safeLink } from "./note-text";

const Link = Mark.create({
  name: "link",
  inclusive: false,
  addAttributes() {
    return { href: { default: null } };
  },
  parseHTML() {
    return [
      {
        tag: "a[href]",
        getAttrs: (node) => (safeLink(node.getAttribute("href") ?? "") ? null : false),
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    const href: unknown = HTMLAttributes.href;
    if (typeof href !== "string" || !safeLink(href)) {
      return ["span", {}, 0];
    }
    return [
      "a",
      {
        href,
        target: "_blank",
        rel: "noopener noreferrer",
        class: "text-emerald-800 underline underline-offset-2",
      },
      0,
    ];
  },
});

export const inlineFormatting = [Bold, Italic, Link];
