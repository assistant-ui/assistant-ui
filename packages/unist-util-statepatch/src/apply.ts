import { insertText } from "./text.ts";
import type { StatepatchOp, StatepatchPath } from "./types.ts";

type Container = Record<string, unknown> | unknown[];

const isContainer = (value: unknown): value is Container =>
  typeof value === "object" && value !== null;

const invalid = (op: { op: string; path: StatepatchPath }) =>
  new Error(
    `unist-util-statepatch: cannot ${op.op} at ${JSON.stringify(op.path)}`,
  );

/**
 * Applies `ops` to `tree` in order, without changing it. The result shares
 * every object and list the operations did not touch with `tree`, so a
 * renderer that compares by identity redraws only the changed subtrees.
 *
 * Throws when an operation's path does not resolve, as statewire does.
 */
export function applyStatepatch<T>(tree: T, ops: readonly StatepatchOp[]): T {
  // Copies made during this call: later operations on the same branch write
  // into them instead of copying again.
  const owned = new WeakSet<object>();
  const own = <C extends Container>(value: C): C => {
    if (owned.has(value)) return value;
    const copy = (Array.isArray(value) ? value.slice() : { ...value }) as C;
    owned.add(copy);
    return copy;
  };

  const update = (
    value: unknown,
    path: StatepatchPath,
    depth: number,
    op: { op: string; path: StatepatchPath },
    change: (target: unknown) => unknown,
  ): unknown => {
    if (depth === path.length) return change(value);
    if (!isContainer(value)) throw invalid(op);
    const key = path[depth]!;
    let child: unknown;
    if (Array.isArray(value)) {
      if (
        typeof key !== "number" ||
        !Number.isInteger(key) ||
        key < 0 ||
        key >= value.length
      )
        throw invalid(op);
      child = value[key];
    } else {
      if (typeof key !== "string" || !Object.hasOwn(value, key))
        throw invalid(op);
      child = value[key];
    }
    const next = update(child, path, depth + 1, op, change);
    if (next === child) return value;
    const copy = own(value);
    (copy as Record<string | number, unknown>)[key] = next;
    return copy;
  };

  let root: unknown = tree;
  for (const op of ops) {
    if (op.op === "mount") {
      root = op.value;
      continue;
    }
    const { path } = op;
    if (path.length === 0) {
      if (op.op !== "replace") throw invalid(op);
      root = op.value;
      continue;
    }
    const last = path[path.length - 1]!;
    const parent = path.slice(0, -1);

    // An `add` whose last segment is a string sets an object key, as `replace` does.
    if (op.op === "add" && typeof last !== "string") {
      root = update(root, parent, 0, op, (target) => {
        if (!Number.isInteger(last) || last < 0) throw invalid(op);
        if (typeof target === "string") {
          if (typeof op.value !== "string") throw invalid(op);
          const next = insertText(target, last, op.value);
          if (next === undefined) throw invalid(op);
          return next;
        }
        if (!Array.isArray(target) || last > target.length) throw invalid(op);
        const copy = own(target);
        copy.splice(last, 0, op.value ?? null);
        return copy;
      });
      continue;
    }

    root = update(root, parent, 0, op, (target) => {
      if (!isContainer(target)) throw invalid(op);
      if (Array.isArray(target)) {
        if (
          typeof last !== "number" ||
          !Number.isInteger(last) ||
          last < 0 ||
          last >= target.length
        )
          throw invalid(op);
        const copy = own(target);
        if (op.op === "remove") copy.splice(last, 1);
        else copy[last] = op.value ?? null;
        return copy;
      }
      if (typeof last !== "string") throw invalid(op);
      if (op.op === "remove") {
        if (!Object.hasOwn(target, last)) throw invalid(op);
        const copy = own(target);
        delete copy[last];
        return copy;
      }
      if (op.value === undefined) throw invalid(op);
      if (Object.hasOwn(target, last) && target[last] === op.value)
        return target;
      const copy = own(target);
      // Defined rather than assigned: assigning `__proto__` sets the prototype.
      Object.defineProperty(copy, last, {
        value: op.value,
        writable: true,
        enumerable: true,
        configurable: true,
      });
      return copy;
    });
  }
  return root as T;
}
