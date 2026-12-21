import { Node } from "unist";

interface DiffOptions {
  key?: (node: Json) => unknown;
}

type Json = Record<string, unknown>;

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

declare function appendText(tree: Node, indexes: readonly number[], text: string): StatepatchOp;

declare function applyStatepatch<T>(tree: T, ops: readonly StatepatchOp[]): T;

declare function diffTrees(from: unknown, to: unknown, _param0?: DiffOptions): StatepatchOp[];

declare function fromStatepatchPath(path: StatepatchPath): {
  indexes: number[];
  field: (string | number)[];
};

declare function indexPath(tree: Node, keys: readonly string[]): number[] | undefined;

declare namespace entry_root_exports {
  export { DiffOptions, MountOp, StatepatchOp, StatepatchPath, appendText, applyStatepatch, diffTrees, fromStatepatchPath, indexPath, insertChild, keyPath, nodeAt, setField, toStatepatchPath };
}

declare function insertChild(tree: Node, indexes: readonly number[], child: Node, index?: number): StatepatchOp;

declare function keyPath(tree: Node, indexes: readonly number[]): string[] | undefined;

declare function nodeAt(tree: Node, indexes: readonly number[]): Node | undefined;

declare function setField(indexes: readonly number[], field: string | StatepatchPath, value: unknown): StatepatchOp;

declare function toStatepatchPath(indexes: readonly number[], field?: StatepatchPath): (string | number)[];

export { entry_root_exports as entry_root };
