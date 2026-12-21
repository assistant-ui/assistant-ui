import type { Literal, Node, Parent } from "unist";
import { nodeAt, toStatepatchPath } from "./path.ts";
import { codePointLength } from "./text.ts";
import type { StatepatchOp, StatepatchPath } from "./types.ts";

const missing = (what: string, indexes: readonly number[]) =>
  new Error(`unist-util-statepatch: no ${what} at ${JSON.stringify(indexes)}`);

/**
 * The operation that appends `text` to the `value` of the literal node at
 * `indexes` in `tree` (the tree before the append).
 */
export function appendText(
  tree: Node,
  indexes: readonly number[],
  text: string,
): StatepatchOp {
  const node = nodeAt(tree, indexes) as Partial<Literal> | undefined;
  if (typeof node?.value !== "string") throw missing("text node", indexes);
  return {
    op: "add",
    path: toStatepatchPath(indexes, ["value", codePointLength(node.value)]),
    value: text,
  };
}

/**
 * The operation that inserts `child` into the parent node at `indexes` in
 * `tree`, before the child at `index`; at the end when `index` is left out.
 */
export function insertChild(
  tree: Node,
  indexes: readonly number[],
  child: Node,
  index?: number,
): StatepatchOp {
  const parent = nodeAt(tree, indexes) as Partial<Parent> | undefined;
  if (!Array.isArray(parent?.children)) throw missing("parent", indexes);
  return {
    op: "add",
    path: toStatepatchPath(indexes, [
      "children",
      index ?? parent.children.length,
    ]),
    value: child,
  };
}

/**
 * The operation that sets `field` (a key, or a path such as `["data", "meta"]`)
 * of the node at `indexes` to `value`, or removes it when `value` is undefined.
 */
export function setField(
  indexes: readonly number[],
  field: string | StatepatchPath,
  value: unknown,
): StatepatchOp {
  const path = toStatepatchPath(
    indexes,
    typeof field === "string" ? [field] : field,
  );
  return value === undefined
    ? { op: "remove", path }
    : { op: "replace", path, value };
}
