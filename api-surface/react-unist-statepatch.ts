import { ComponentType, ReactNode } from "react";

import { Node } from "unist";

interface DiffOptions {
  key?: (node: Json) => unknown;
}

type Json = Record<string, unknown>;

type Listener = () => void;

type MountOp = {
  op: "mount";
  value: unknown;
};

type StatepatchOp = MountOp | {
  op: "add";
  path: StatepatchPath;
  value: unknown;
} | {
  op: "replace";
  path: StatepatchPath;
  value: unknown;
} | {
  op: "remove";
  path: StatepatchPath;
};

type StatepatchPath = readonly (string | number)[];

type TreeComponentProps<N extends Node = Node> = {
  node: N;
  children?: ReactNode;
} & Record<string, unknown>;

type TreeComponents = Partial<Record<string, ComponentType<TreeComponentProps<any>>>>;

declare function TreeRenderer(_param0: TreeRendererProps): import("react").JSX.Element;

interface TreeRendererProps {
  tree: TreeStore | Node;
  components?: TreeComponents;
  deep?: readonly string[];
  nameOf?: (node: Node) => string;
  propsOf?: (node: Node) => Record<string, unknown> | undefined;
  path?: string;
}

declare class TreeStore<T extends Node = Node> {
  #private;
  constructor(tree?: T, _param1?: TreeStoreOptions);
  get(): T | undefined;
  nodeAt(indexes: readonly number[]): Node | undefined;
  subscribe(indexes: readonly number[], listener: Listener, deep?: boolean): () => void;
  apply(ops: readonly StatepatchOp[]): void;
  set(tree: T): void;
}

interface TreeStoreOptions {
  key?: DiffOptions["key"];
}

declare const hastComponents: TreeComponents;

declare const hastNameOf: (node: Node) => string;

declare function hastPropsOf(node: Node): Record<string, unknown> | undefined;

declare namespace entry_hast_exports {
  export { hastComponents, hastNameOf, hastPropsOf };
}

declare namespace entry_root_exports {
  export { TreeComponentProps, TreeComponents, TreeRenderer, TreeRendererProps, TreeStore, TreeStoreOptions, useTreeNode };
}

declare function useTreeNode<N extends Node = Node>(store: TreeStore, path?: string): N | undefined;

export { entry_hast_exports as entry_hast, entry_root_exports as entry_root };
