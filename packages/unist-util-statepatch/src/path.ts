import type { Node, Parent } from "unist";
import type { StatepatchPath } from "./types.ts";

const childrenOf = (node: Node): Node[] | undefined => {
  const children = (node as Partial<Parent>).children;
  return Array.isArray(children) ? children : undefined;
};

const keyOfNode = (node: Node): string | undefined => {
  const key = (node.data as { key?: unknown } | undefined)?.key;
  return typeof key === "string" ? key : undefined;
};

/**
 * The statepatch path of the node at `indexes` (child indexes from the root,
 * as `unist-util-visit` gives ancestors), followed by `field` inside that node:
 * `toStatepatchPath([2, 0], ["value"])` is `["children", 2, "children", 0, "value"]`.
 */
export function toStatepatchPath(
  indexes: readonly number[],
  field: StatepatchPath = [],
): (string | number)[] {
  const path: (string | number)[] = [];
  for (const index of indexes) path.push("children", index);
  path.push(...field);
  return path;
}

/**
 * The node a statepatch path points into, as child indexes from the root,
 * and the rest of the path inside that node: the inverse of `toStatepatchPath`.
 */
export function fromStatepatchPath(path: StatepatchPath): {
  indexes: number[];
  field: (string | number)[];
} {
  const indexes: number[] = [];
  let i = 0;
  while (
    i + 1 < path.length &&
    path[i] === "children" &&
    typeof path[i + 1] === "number"
  ) {
    indexes.push(path[i + 1] as number);
    i += 2;
  }
  return { indexes, field: path.slice(i) };
}

/** The node at `indexes` in `tree`, or undefined when there is none. */
export function nodeAt(
  tree: Node,
  indexes: readonly number[],
): Node | undefined {
  let node: Node | undefined = tree;
  for (const index of indexes) node = node && childrenOf(node)?.[index];
  return node;
}

/**
 * The child indexes of the node reached by following `keys` from the root,
 * each matched against a child's `data.key`; undefined when one is missing.
 */
export function indexPath(
  tree: Node,
  keys: readonly string[],
): number[] | undefined {
  const indexes: number[] = [];
  let node = tree;
  for (const key of keys) {
    const children = childrenOf(node);
    const index = children?.findIndex((child) => keyOfNode(child) === key);
    if (index === undefined || index < 0) return undefined;
    indexes.push(index);
    node = children![index]!;
  }
  return indexes;
}

/**
 * The `data.key`s of the nodes at `indexes`, from the root's child down;
 * undefined when a node is missing or has no key.
 */
export function keyPath(
  tree: Node,
  indexes: readonly number[],
): string[] | undefined {
  const keys: string[] = [];
  let node = tree;
  for (const index of indexes) {
    const child = childrenOf(node)?.[index];
    const key = child && keyOfNode(child);
    if (key === undefined) return undefined;
    keys.push(key);
    node = child!;
  }
  return keys;
}
