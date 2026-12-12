import { safeLink } from "./note-text";

const allowed = new Set([
  "p",
  "div",
  "br",
  "h1",
  "h2",
  "h3",
  "ul",
  "ol",
  "li",
  "b",
  "strong",
  "i",
  "em",
  "a",
]);
const discarded = new Set([
  "script",
  "style",
  "template",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "video",
  "audio",
  "picture",
  "img",
  "link",
  "meta",
  "input",
  "noscript",
]);

// Template content stays inert. Only freshly constructed elements and text
// can reach the editor's HTML parser, never original URLs, styles or handlers.
export function cleanPaste(html: string) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const output = document.createElement("div");
  const walker = document.createTreeWalker(
    template.content,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        return discarded.has(node.nodeName.toLowerCase())
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      },
    },
  );
  const parents = new Map<Node, HTMLElement>([[template.content, output]]);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentNode && parents.get(node.parentNode);
    if (!parent) {
      continue;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      parent.append(node.textContent ?? "");
      continue;
    }
    const source = node as HTMLElement;
    const tag = source.localName;
    const href = source.getAttribute("href");
    let target = parent;
    if (allowed.has(tag) && (tag !== "a" || (href && safeLink(href)))) {
      target = document.createElement(tag);
      parent.append(target);
      if (tag === "a" && href) {
        target.setAttribute("href", href);
      }
      if (tag === "ol") {
        const start = source.getAttribute("start");
        const type = source.getAttribute("type");
        if (start && /^-?\d+$/.test(start) && Number.isSafeInteger(Number(start))) {
          target.setAttribute("start", start);
        }
        if (type && /^[1aAiI]$/.test(type)) {
          target.setAttribute("type", type);
        }
      }
      if (tag === "ul" && source.dataset.type === "taskList") {
        target.dataset.type = "taskList";
      }
      if (tag === "li" && source.dataset.type === "taskItem") {
        target.dataset.type = "taskItem";
        target.dataset.checked = String(source.dataset.checked === "true");
      }
    }
    if (/^(bold|[6-9]00)$/.test(source.style?.fontWeight)) {
      const bold = document.createElement("strong");
      target.append(bold);
      target = bold;
    }
    if (source.style?.fontStyle === "italic") {
      const italic = document.createElement("em");
      target.append(italic);
      target = italic;
    }
    parents.set(node, target);
  }
  return output.textContent?.trim() ? output.innerHTML : "";
}
