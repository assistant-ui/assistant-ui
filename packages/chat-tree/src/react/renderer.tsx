"use client";

import { tokenRuns, TOKEN_CLASSES } from "@assistant-ui/trajectory/tree";
import type { Element, Text } from "hast";
import {
  createContext,
  createElement,
  memo,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react";
import type { Node, Parent } from "unist";
import { indexesOf, TreeStore } from "./store.ts";

/**
 * What a component gets: its `node`, and its children already rendered.
 * For a hast element, its properties too, as React props (`className`, `href`).
 *
 * A component redraws when its node's own fields or its list of children
 * change, not when something deeper does: draw descendants through
 * `children`, or list the component's name in `deep` to read them from `node`.
 */
export type TreeComponentProps<N extends Node = Node> = {
  node: N;
  children?: ReactNode;
} & Record<string, unknown>;

/** Components by hast tag name (`p`, `code`), or by node type for every other node (`message`, `tool-call`, `text`). */
export type TreeComponents = Partial<
  Record<string, ComponentType<TreeComponentProps<any>>>
>;

export interface TreeRendererProps {
  /** A store that frames keep current, or a tree to draw as it is. */
  tree: TreeStore | Node;
  components?: TreeComponents;
  /**
   * Names whose components draw their whole subtree from `node`, so they
   * redraw on any change under them. Defaults to `["code"]`, whose default
   * component colors its text by `data.tokens`.
   */
  deep?: readonly string[];
}

interface Context {
  store: TreeStore;
  components: TreeComponents;
  deep: ReadonlySet<string>;
}

const TreeContext = createContext<Context | null>(null);

const DEFAULT_DEEP = ["code"];

/** The name a node's component is listed under. */
const nameOf = (node: Node | undefined): string | undefined =>
  node?.type === "element" ? (node as Element).tagName : node?.type;

/**
 * Draws a unist tree (hast inside, any other node by its type) with your
 * components, like react-markdown draws markdown. Given a `TreeStore`, each
 * node subscribes to its own path, so a frame redraws only the nodes it
 * changed.
 */
export function TreeRenderer({
  tree,
  components = {},
  deep = DEFAULT_DEEP,
}: TreeRendererProps) {
  // A plain tree carries no frames to say what changed: a new one redraws whole.
  const store = useMemo(
    () => (tree instanceof TreeStore ? tree : new TreeStore(tree)),
    [tree],
  );
  const deepSet = useMemo(() => new Set(deep), [deep]);
  const context = useMemo(
    () => ({ store, components, deep: deepSet }),
    [store, components, deepSet],
  );
  return (
    <TreeContext.Provider value={context}>
      <NodeView path="" />
    </TreeContext.Provider>
  );
}

const childrenOf = (node: Node, path: string): ReactNode => {
  const children = (node as Partial<Parent>).children;
  if (!Array.isArray(children) || children.length === 0) return undefined;
  const prefix = path === "" ? "" : `${path}.`;
  return children.map((_, i) => <NodeView key={i} path={`${prefix}${i}`} />);
};

const NodeView = memo(function NodeView({ path }: { path: string }) {
  const { store, components, deep } = useContext(TreeContext)!;
  const indexes = useMemo(() => indexesOf(path), [path]);
  const isDeep = deep.has(nameOf(store.nodeAt(indexes)) ?? "");
  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(indexes, listener, isDeep),
    [store, indexes, isDeep],
  );
  const read = () => store.nodeAt(indexes);
  const node = useSyncExternalStore(subscribe, read, read);
  if (node === undefined) return null;
  const name = nameOf(node)!;
  const Component = components[name];
  if (node.type === "text") {
    return Component ? <Component node={node} /> : (node as Text).value;
  }
  const children = childrenOf(node, path);
  if (node.type === "element") {
    const element = node as Element;
    const props = propsOf(element);
    if (Component)
      return (
        <Component node={node} {...props}>
          {children}
        </Component>
      );
    return defaultElement(element, props, children);
  }
  return Component ? (
    <Component node={node}>{children}</Component>
  ) : (
    <>{children}</>
  );
});

/** Tags drawn as themselves when no component is given; any other draws its children. */
const TAGS = new Set([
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
  "em",
  "strong",
  "del",
  "sup",
  "sub",
  "section",
  "span",
  "div",
  "a",
  "img",
  "input",
]);

/** hast properties as React props: class lists joined, `data*` and `aria*` spelled as attributes. */
function propsOf(element: Element): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(element.properties)) {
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

function defaultElement(
  element: Element,
  props: Record<string, unknown>,
  children: ReactNode,
): ReactNode {
  switch (element.tagName) {
    case "code":
      return <CodeTokens node={element} {...props} />;
    case "a":
      return (
        <a {...props} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      );
    case "input":
      return <input {...props} readOnly />;
    default:
      return TAGS.has(element.tagName) ? (
        createElement(element.tagName, props, children)
      ) : (
        <>{children}</>
      );
  }
}

/** A code element's text, colored by its `data.tokens`: each token class as `--aui-tok-<class>`, github-light and dimmed by default. */
export function CodeTokens({
  node,
  ...props
}: { node: Element } & Record<string, unknown>) {
  const text = textOf(node);
  const tokens = node.data?.tokens;
  if (!tokens?.length) return <code {...props}>{text}</code>;
  const out: ReactNode[] = [];
  let at = 0;
  for (const [start, end, cls] of tokenRuns(tokens)) {
    if (start > at) out.push(text.slice(at, start));
    const [name, light, dark] = TOKEN_CLASSES[cls] ?? TOKEN_CLASSES[0]!;
    out.push(
      <span
        key={start}
        style={{
          color: `var(--aui-tok-${name}, light-dark(${light}, ${dark}))`,
        }}
      >
        {text.slice(start, end)}
      </span>,
    );
    at = end;
  }
  if (at < text.length) out.push(text.slice(at));
  return <code {...props}>{out}</code>;
}

function textOf(node: Node): string {
  if (node.type === "text") return (node as Text).value;
  const children = (node as Partial<Parent>).children;
  return Array.isArray(children) ? children.map(textOf).join("") : "";
}
