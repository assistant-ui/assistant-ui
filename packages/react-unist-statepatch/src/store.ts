import type { Node } from "unist";
import {
  applyStatepatch,
  diffTrees,
  fromStatepatchPath,
  nodeAt,
  type DiffOptions,
  type StatepatchOp,
} from "unist-util-statepatch";

type Listener = () => void;

/** Listeners on one node, and the slots of its children, by index. */
interface Slot {
  /** Called when the node's own fields or its list of children change. */
  own: Set<Listener>;
  /** Called when anything at or under the node changes. */
  deep: Set<Listener>;
  children: Map<number, Slot>;
}

const slot = (): Slot => ({
  own: new Set(),
  deep: new Set(),
  children: new Map(),
});

// Only snapshots owned by the store are known to be immutable all the way down.
const snapshots = new WeakSet<object>();

function snapshot<T>(value: T): T {
  if (typeof value !== "object" || value === null || snapshots.has(value))
    return value;
  const copy = Array.isArray(value)
    ? value.map(snapshot)
    : Object.fromEntries(
        Object.entries(value).map(([key, child]) => [key, snapshot(child)]),
      );
  snapshots.add(copy);
  return Object.freeze(copy) as T;
}

/** A node's path as its child indexes from the root, joined by dots; the root is "". */
export const indexesOf = (path: string): number[] =>
  path === "" ? [] : path.split(".").map(Number);

/** Experimental: any release can change it. */
export interface TreeStoreOptions {
  /** What tells a list's nodes apart beside their type when a mount is applied as a diff (`diffTrees`'s `key`). */
  key?: DiffOptions["key"];
}

/**
 * A tree that statepatch frames keep current, and who to tell about each
 * change. Each operation's path says which node it changed, so only that
 * node's listeners are called, not its ancestors': a text that grows tells
 * its text node, a new paragraph tells its parent, and a component that
 * draws a whole subtree (a highlighted code block) subscribes deep.
 *
 * Reads return frozen snapshots. Frames share unchanged nodes and leave
 * caller-owned input trees untouched.
 *
 * Experimental: any release can change it.
 */
export class TreeStore<T extends Node = Node> {
  private tree: T | undefined;
  private readonly root = slot();
  private readonly diffOptions: DiffOptions;

  constructor(tree?: T, { key }: TreeStoreOptions = {}) {
    this.tree = snapshot(tree);
    this.diffOptions = key ? { key } : {};
  }

  get(): T | undefined {
    return this.tree;
  }

  nodeAt(indexes: readonly number[]): Node | undefined {
    return this.tree && nodeAt(this.tree, indexes);
  }

  subscribe(
    indexes: readonly number[],
    listener: Listener,
    deep = false,
  ): () => void {
    let at = this.root;
    const above: Slot[] = [];
    for (const index of indexes) {
      let next = at.children.get(index);
      if (!next) at.children.set(index, (next = slot()));
      above.push(at);
      at = next;
    }
    const set = deep ? at.deep : at.own;
    set.add(listener);
    return () => {
      set.delete(listener);
      let child = at;
      for (let depth = above.length - 1; depth >= 0; depth--) {
        const parent = above[depth]!;
        const index = indexes[depth]!;
        // A slot dropped before this call may have another in its place.
        if (!isEmpty(child) || parent.children.get(index) !== child) return;
        parent.children.delete(index);
        child = parent;
      }
    };
  }

  /**
   * Applies a frame. A mount onto a tree already held is applied as the
   * difference, so a stream that starts over (a new request, a reconnect)
   * redraws only what it changed.
   */
  apply(ops: readonly StatepatchOp[]): void {
    const first = ops[0];
    if (first?.op === "mount" && this.tree !== undefined) {
      const ops2 = [
        ...diffTrees(this.tree, first.value, this.diffOptions),
        ...ops.slice(1),
      ];
      return this.apply(ops2);
    }
    if (ops.length === 0) return;
    this.tree = snapshot(applyStatepatch(this.tree as T, ops));
    const called = new Set<Listener>();
    for (const op of ops) this.collect(op, called);
    for (const listener of called) listener();
  }

  /** Sets the whole tree, as the difference from the one held. */
  set(tree: T): void {
    this.apply([{ op: "mount", value: tree }]);
  }

  private collect(op: StatepatchOp, out: Set<Listener>): void {
    if (op.op === "mount" || op.path.length === 0) {
      everything(this.root, out);
      return;
    }
    const { indexes, field } = fromStatepatchPath(op.path);
    if (field.length === 0) {
      // A child slot: `children[i]` of the node before it.
      const parent = indexes.slice(0, -1);
      const index = indexes.at(-1)!;
      const at = this.slotAt(parent, out);
      if (!at) return;
      for (const listener of at.own) out.add(listener);
      if (op.op === "replace") {
        const child = at.children.get(index);
        if (child) everything(child, out);
        return;
      }
      // Siblings after it moved: each now shows another node.
      for (const [i, child] of at.children)
        if (i >= index) everything(child, out);
      return;
    }
    const at = this.slotAt(indexes, out);
    if (!at) return;
    for (const listener of at.own) out.add(listener);
    if (field[0] === "children") everything(at, out);
  }

  /** The slot at `indexes`, calling the deep listeners on the way to it. */
  private slotAt(indexes: readonly number[], out: Set<Listener>) {
    let at: Slot | undefined = this.root;
    for (const listener of at.deep) out.add(listener);
    for (const index of indexes) {
      at = at.children.get(index);
      if (!at) return undefined;
      for (const listener of at.deep) out.add(listener);
    }
    return at;
  }
}

const isEmpty = (at: Slot): boolean =>
  at.own.size === 0 && at.deep.size === 0 && at.children.size === 0;

function everything(at: Slot, out: Set<Listener>): void {
  for (const listener of at.own) out.add(listener);
  for (const listener of at.deep) out.add(listener);
  for (const child of at.children.values()) everything(child, out);
}
