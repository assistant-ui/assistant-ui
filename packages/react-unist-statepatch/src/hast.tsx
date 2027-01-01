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
 *
 * Experimental: any release can change it.
 */
export const hastNameOf = (node: Node): string =>
  node.type === "element" ? (node as Element).tagName : node.type;

/** Properties React reads as more than an attribute: hast never means them, and a tree is data from elsewhere. */
const isReactProp = (key: string): boolean =>
  /^on/i.test(key) ||
  key === "dangerouslySetInnerHTML" ||
  key === "style" ||
  key === "ref" ||
  key === "key" ||
  key === "children" ||
  key === "node";

/** Properties whose `false` is not the same as leaving them out. */
const SAYS_FALSE =
  /^(?:(?:aria|data)[A-Z].*|checked|contentEditable|draggable|spellCheck)$/;

/**
 * hast properties as React props: class lists joined, `data*` and `aria*` spelled as attributes (`ariaDescribedBy` as `aria-describedby`). Event handlers, `style` and React's own props are left out.
 *
 * Experimental: any release can change it.
 */
export function hastPropsOf(node: Node): Record<string, unknown> | undefined {
  if (node.type !== "element") return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(
    (node as Partial<Element>).properties ?? {},
  )) {
    if (value === undefined || value === null) continue;
    if (value === false && !SAYS_FALSE.test(key)) continue;
    if (isReactProp(key)) continue;
    const name = /^data[A-Z]/.test(key)
      ? key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
      : /^aria[A-Z]/.test(key)
        ? `aria-${key.slice(4).toLowerCase()}`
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
];

/** A link within the page, such as a footnote's, which stays in this tab. */
const isFragment = (href: unknown): boolean =>
  typeof href === "string" && href.startsWith("#");

/** Whether a link or image may point at `url`: a relative one, or one of the schemes react-markdown allows. */
const isSafeUrl = (url: unknown): boolean =>
  typeof url === "string" &&
  // Browsers drop control characters and spaces before they read the scheme.
  /^(?:https?:|ircs?:|mailto:|xmpp:|[^:]*(?:[/?#]|$))/i.test(
    url.replace(/[^!-\u{10ffff}]/gu, ""),
  );

const withSafeUrl = (props: Record<string, unknown>, name: string) => {
  if (props[name] === undefined || isSafeUrl(props[name])) return props;
  const { [name]: _, ...rest } = props;
  return rest;
};

const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" } as const;

const tag = (name: string) =>
  function HastTag({ node: _, children, ...props }: TreeComponentProps) {
    return createElement(name, props, children as ReactNode);
  };

/** Experimental: any release can change it. */
export const hastComponents: TreeComponents = {
  ...Object.fromEntries(TAGS.map((name) => [name, tag(name)])),
  a: ({ node: _, children, ...props }: TreeComponentProps) => (
    <a
      {...withSafeUrl(props, "href")}
      {...(!isFragment(props["href"]) && NEW_TAB)}
    >
      {children as ReactNode}
    </a>
  ),
  img: ({ node: _, children: __, ...props }: TreeComponentProps) => (
    <img {...withSafeUrl(props, "src")} referrerPolicy="no-referrer" />
  ),
  input: ({ node: _, children: __, ...props }: TreeComponentProps) => (
    // React keeps a box checked when `checked` goes away instead of turning false.
    <input
      {...props}
      {...(/^(?:checkbox|radio)$/i.test(String(props["type"])) && {
        checked: props["checked"] === true,
      })}
      readOnly
    />
  ),
};
