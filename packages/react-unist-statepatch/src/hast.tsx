import type { Element } from "hast";
import { createElement, type ReactNode } from "react";
import type { Node } from "unist";
import type { TreeComponentProps, TreeComponents } from "./renderer.tsx";

/**
 * hast for `TreeRenderer`: elements named by tag (`p`, `code`), every other
 * node by type, their properties as React props, and components that draw
 * the safe tags as themselves. Pass all three:
 *
 * ```tsx
 * <TreeRenderer tree={store} nameOf={hastNameOf} propsOf={hastPropsOf}
 *   components={{ ...hastComponents, h2: MyHeading }} />
 * ```
 */
export const hastNameOf = (node: Node): string =>
  node.type === "element" ? (node as Element).tagName : node.type;

/** hast properties as React props: class lists joined, `data*` and `aria*` spelled as attributes. */
export function hastPropsOf(node: Node): Record<string, unknown> | undefined {
  if (node.type !== "element") return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries((node as Element).properties)) {
    if (value === undefined || value === null || value === false) continue;
    const name = /^(?:data|aria)[A-Z]/.test(key)
      ? key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
      : key === "align"
        ? "data-align"
        : key;
    out[name] = Array.isArray(value) ? value.join(" ") : value;
  }
  return out;
}

/** Tags drawn as themselves; an element with any other tag draws its children. */
const TAGS = [
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "br",
  "blockquote",
  "ol",
  "ul",
  "li",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "pre",
  "code",
  "em",
  "strong",
  "del",
  "sup",
  "sub",
  "section",
  "span",
  "div",
  "img",
];

const tag = (name: string) =>
  function HastTag({ node: _, children, ...props }: TreeComponentProps) {
    return createElement(name, props, children as ReactNode);
  };

export const hastComponents: TreeComponents = {
  ...Object.fromEntries(TAGS.map((name) => [name, tag(name)])),
  a: ({ node: _, children, ...props }: TreeComponentProps) => (
    <a {...props} target="_blank" rel="noopener noreferrer">
      {children as ReactNode}
    </a>
  ),
  input: ({ node: _, children: __, ...props }: TreeComponentProps) => (
    <input {...props} readOnly />
  ),
};
