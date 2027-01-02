import type { Element as HastElement, Root } from "hast";
import {
  isLeftToRight,
  SAFE_TAGS,
  safeUrl,
  type SafeElement,
  type SafeHast,
  type SafeTag,
} from "./safe-hast.ts";
import { tokenColor } from "./token-color.ts";
import { tokenRuns } from "./tree/nodes.ts";

/** What one DOM node is drawn from: text (`cls`: a colored token's), or an element of SafeHast. */
type View =
  | { tag: "#text"; value: string }
  | { tag: "#token"; value: string; cls: number }
  | { tag: SafeTag; element: SafeElement };

interface Drawn {
  view: View;
  /** The node its parent holds, and the one that holds its children: they differ for a table, which scrolls in a box. */
  outer: ChildNode;
  inner: Node;
  children: Drawn[];
}

const isElement = (
  view: View,
): view is Extract<View, { element: SafeElement }> => "element" in view;

const listOf = (nodes: unknown) =>
  (Array.isArray(nodes) ? nodes : []) as (Root["children"][number] | null)[];

/** Any node's text, of a tree that may lack what hast requires. */
const wordsOf = (node: Root["children"][number] | null): string =>
  node?.type === "text"
    ? String(node.value ?? "")
    : node?.type === "element"
      ? listOf(node.children).map(wordsOf).join("")
      : "";

/** `nodes` as views: an element SafeHast doesn't have as its text, any other kind of node as nothing. */
function viewsOf(nodes: unknown): View[] {
  const views: View[] = [];
  for (const node of listOf(nodes)) {
    if (node?.type === "element" && SAFE_TAGS.has(node.tagName))
      views.push({
        tag: node.tagName as SafeTag,
        element: node as SafeElement,
      });
    else if (node?.type === "text" || node?.type === "element")
      views.push({ tag: "#text", value: wordsOf(node) });
  }
  return views;
}

/** A code element's text cut at its tokens; whole and plain when they don't follow each other inside the text. */
function codeViews(code: HastElement): View[] {
  const value = wordsOf(code);
  const { tokens } = code.data ?? {};
  const runs = tokenRuns(Array.isArray(tokens) ? tokens : undefined);
  const isOrdered = runs.every(
    ([start, end], i) =>
      start >= (runs[i - 1]?.[1] ?? 0) && end >= start && end <= value.length,
  );
  if (!isOrdered) return [{ tag: "#text", value }];
  const views: View[] = [];
  let at = 0;
  const plain = (to: number) => {
    if (to > at) views.push({ tag: "#text", value: value.slice(at, to) });
  };
  for (const [start, end, cls] of runs) {
    if (cls === 0) continue;
    plain(start);
    views.push({ tag: "#token", value: value.slice(start, end), cls });
    at = end;
  }
  plain(value.length);
  return views;
}

const childViews = (view: View): View[] =>
  !isElement(view)
    ? []
    : view.tag === "code"
      ? codeViews(view.element)
      : viewsOf(view.element.children);

function setAttribute(node: Element, name: string, value: string | undefined) {
  if (value === undefined) node.removeAttribute(name);
  else if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}

const ALIGNS = new Set(["left", "center", "right"]);

/** The only properties SafeHast's elements have, each set by its name here. */
function setProperties(node: HTMLElement, element: SafeElement) {
  switch (element.tagName) {
    case "a": {
      const href = element.properties?.href;
      const url = typeof href === "string" ? safeUrl(href) : undefined;
      setAttribute(node, "href", url);
      setAttribute(node, "title", url);
      break;
    }
    case "ol": {
      const start = element.properties?.start;
      setAttribute(
        node,
        "start",
        Number.isInteger(start) ? String(start) : undefined,
      );
      break;
    }
    case "pre": {
      const [code] = listOf(element.children);
      const ltr = code?.type === "element" && isLeftToRight(code);
      setAttribute(node, "dir", ltr ? "ltr" : undefined);
      node.style.textAlign = ltr ? "left" : "";
      break;
    }
    case "th":
    case "td": {
      const align = element.properties?.align;
      node.style.textAlign = align && ALIGNS.has(align) ? align : "";
      break;
    }
  }
}

/** Keeps a table's box focusable while it scrolls, so the keyboard can scroll it: WebKit doesn't by itself. A `title` names it: an `aria-label` would stand in for the cells in the name of a button around it, such as a folded thought. */
function focusWhileScrolling(box: HTMLElement, table: HTMLElement) {
  if (typeof ResizeObserver === "undefined") return;
  // Its own empty title keeps the box's from showing as a tooltip over the cells.
  table.title = "";
  const observer = new ResizeObserver(() => {
    // WebKit can round a table that fits up by a pixel.
    const scrolls = box.scrollWidth > box.clientWidth + 1;
    setAttribute(box, "tabindex", scrolls ? "0" : undefined);
    setAttribute(box, "role", scrolls ? "group" : undefined);
    setAttribute(box, "title", scrolls ? "Table" : undefined);
  });
  observer.observe(box);
  observer.observe(table);
}

function create(document: Document, view: View): Drawn {
  if (view.tag === "#text") {
    const text = document.createTextNode(view.value);
    return { view, outer: text, inner: text, children: [] };
  }
  if (!isElement(view)) {
    const span = document.createElement("span");
    span.style.color = tokenColor(view.cls);
    const text = document.createTextNode(view.value);
    span.append(text);
    return { view, outer: span, inner: text, children: [] };
  }
  const node = document.createElement(view.tag);
  let outer: HTMLElement = node;
  if (view.tag === "a") {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  } else if (view.tag === "pre") {
    // Focusable, so the keyboard can scroll it.
    node.tabIndex = 0;
    node.style.overflowX = "auto";
    node.style.color = tokenColor(0);
  } else if (view.tag === "table") {
    outer = document.createElement("div");
    outer.style.overflowX = "auto";
    outer.append(node);
    focusWhileScrolling(outer, node);
  }
  setProperties(node, view.element);
  const children = childViews(view).map((child) => create(document, child));
  node.append(...children.map((child) => child.outer));
  return { view, outer, inner: node, children };
}

/** Whether `drawn` became `view` in place. */
function update(drawn: Drawn, view: View): boolean {
  const was = drawn.view;
  if (isElement(view)) {
    if (!isElement(was) || was.tag !== view.tag) return false;
    if (was.element !== view.element) {
      setProperties(drawn.inner as HTMLElement, view.element);
      reconcile(drawn.inner, drawn.children, childViews(view));
    }
  } else {
    if (isElement(was) || was.tag !== view.tag) return false;
    if (view.tag === "#token" && (was as typeof view).cls !== view.cls)
      return false;
    if (view.value === was.value) return true;
    const text = drawn.inner as Text;
    // Replacing only the tail keeps a selection in the unchanged prefix. Read
    // from the page, where a highlighter can have split the text.
    const old = text.data;
    let keep = view.value.startsWith(old) ? old.length : 0;
    while (old.charCodeAt(keep) === view.value.charCodeAt(keep)) keep++;
    text.replaceData(keep, old.length - keep, view.value.slice(keep));
  }
  drawn.view = view;
  return true;
}

function reconcile(parent: Node, drawn: Drawn[], views: View[]) {
  for (const [i, view] of views.entries()) {
    const old = drawn[i];
    if (old && update(old, view)) continue;
    const next = create(parent.ownerDocument!, view);
    if (old) old.outer.replaceWith(next.outer);
    else parent.appendChild(next.outer);
    drawn[i] = next;
  }
  for (const { outer } of drawn.splice(views.length)) outer.remove();
}

// A server has no HTMLElement, and only needs the class to exist.
const Base =
  globalThis.HTMLElement ?? (class {} as unknown as typeof HTMLElement);

/**
 * `<safe-hast>`: draws the SafeHast its `tree` property holds, in the page's
 * own styles (it has no shadow root). Every node is made by name from
 * SafeHast's closed set, never from markup. A new `tree` changes only what
 * differs: a node that is the same object as before is skipped, and a text
 * node keeps its unchanged prefix.
 */
export class SafeHastElement extends Base {
  #tree: SafeHast | undefined;
  #drawn: Drawn[] | undefined;
  /** The inline `white-space` the page had set, while a written tree's stands in its place. */
  #wrapBefore: string | undefined;

  get tree(): SafeHast | undefined {
    return this.#tree;
  }

  set tree(tree: SafeHast | undefined) {
    if (tree === this.#tree) return;
    this.#tree = tree;
    if (!this.#drawn) {
      // What a server sent in its place.
      this.replaceChildren();
      this.#drawn = [];
    }
    // Text that wasn't read as Markdown keeps its line breaks and spaces.
    const { written } = (tree as { data?: { written?: unknown } })?.data ?? {};
    if (written === true && this.#wrapBefore === undefined) {
      this.#wrapBefore = this.style.whiteSpace;
      this.style.whiteSpace = "pre-wrap";
    } else if (written !== true && this.#wrapBefore !== undefined) {
      this.style.whiteSpace = this.#wrapBefore;
      this.#wrapBefore = undefined;
    }
    reconcile(this, this.#drawn, tree ? viewsOf(tree.children) : []);
  }

  connectedCallback() {
    // A tree set before the element was defined is a plain property that hides the accessor.
    if (!Object.hasOwn(this, "tree")) return;
    const { tree } = this;
    delete (this as { tree?: SafeHast }).tree;
    this.tree = tree;
  }
}

/** Defines `<safe-hast>`, unless the page has it already (from another copy of this package, say). Does nothing on a server. */
export function defineSafeHast() {
  if (
    typeof customElements !== "undefined" &&
    !customElements.get("safe-hast")
  ) {
    customElements.define("safe-hast", SafeHastElement);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "safe-hast": SafeHastElement;
  }
}
