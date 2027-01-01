"use client";

import {
  createContext,
  memo,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react";
import type { Literal, Node, Parent } from "unist";
import { nodeAt } from "unist-util-statepatch";
import { indexesOf, TreeStore } from "./store.ts";

/**
 * What a component gets: its `node`, its children already rendered, and
 * whatever `propsOf` adds for it.
 *
 * A component redraws when its node's own fields or its list of children
 * change, not when something deeper does: draw descendants through
 * `children`, or list the component's name in `deep` to read them from `node`.
 *
 * Experimental: any release can change it.
 */
export type TreeComponentProps<N extends Node = Node> = {
  node: N;
  children?: ReactNode;
} & Record<string, unknown>;

/**
 * Components by the name `nameOf` gives a node: its type, unless you say otherwise.
 *
 * Experimental: any release can change it.
 */
export type TreeComponents = Partial<
  Record<string, ComponentType<TreeComponentProps<any>>>
>;

/** Experimental: any release can change it. */
export interface TreeRendererProps {
  /** A store that frames keep current, or a tree to draw as it is. */
  tree: TreeStore | Node;
  components?: TreeComponents;
  /** Names whose components draw their whole subtree from `node`, so they redraw on any change under it. */
  deep?: readonly string[];
  /** The name a node's component is listed under. Defaults to its `type`. */
  nameOf?: (node: Node) => string;
  /** Props a node's component gets beside `node` and `children`. */
  propsOf?: (node: Node) => Record<string, unknown> | undefined;
  /** The node to draw, as child indexes from the root joined by dots. Defaults to the root, `""`. */
  path?: string;
}

interface Context {
  store: Pick<TreeStore, "nodeAt" | "subscribe">;
  components: TreeComponents;
  deep: ReadonlySet<string>;
  nameOf: (node: Node) => string;
  propsOf: ((node: Node) => Record<string, unknown> | undefined) | undefined;
}

const TreeContext = createContext<Context | null>(null);

const NO_DEEP: readonly string[] = [];
const NO_COMPONENTS: TreeComponents = {};
const typeOf = (node: Node) => node.type;
const NOTHING_TO_STOP = () => {};

const plain = (tree: Node): Context["store"] => ({
  nodeAt: (indexes) => nodeAt(tree, indexes),
  subscribe: () => NOTHING_TO_STOP,
});

/**
 * Draws a unist tree with your components, one per node, picked by the
 * node's type. A node with no component draws its children, or its `value`
 * if it is a literal. Given a `TreeStore`, each node subscribes to its own
 * path, so a frame redraws only the nodes it changed.
 *
 * Experimental: any release can change it.
 */
export function TreeRenderer({
  tree,
  components = NO_COMPONENTS,
  deep = NO_DEEP,
  nameOf = typeOf,
  propsOf,
  path = "",
}: TreeRendererProps) {
  const store = useMemo(
    () => (tree instanceof TreeStore ? tree : plain(tree)),
    [tree],
  );
  const deepSet = useMemo(() => new Set(deep), [deep]);
  const context = useMemo(
    () => ({ store, components, deep: deepSet, nameOf, propsOf }),
    [store, components, deepSet, nameOf, propsOf],
  );
  return (
    <TreeContext.Provider value={context}>
      <NodeView path={path} />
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
  const { store, components, deep, nameOf, propsOf } = useContext(TreeContext)!;
  const indexes = useMemo(() => indexesOf(path), [path]);
  const at = store.nodeAt(indexes);
  const isDeep = at !== undefined && deep.has(nameOf(at));
  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(indexes, listener, isDeep),
    [store, indexes, isDeep],
  );
  const read = () => store.nodeAt(indexes);
  const node = useSyncExternalStore(subscribe, read, read);
  if (node === undefined) return null;
  const name = nameOf(node);
  const Component = Object.hasOwn(components, name)
    ? components[name]
    : undefined;
  const children = childrenOf(node, path);
  if (Component)
    return (
      <Component {...propsOf?.(node)} node={node}>
        {children}
      </Component>
    );
  const value = (node as Partial<Literal>).value;
  if (
    children === undefined &&
    (typeof value === "string" || typeof value === "number")
  )
    return value;
  return <>{children}</>;
});
