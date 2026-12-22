import { codePointLength } from "./text.ts";
import type { StatepatchOp, StatepatchPath } from "./types.ts";

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** `node.data.key`: the key nodes are matched by unless `DiffOptions.key` says otherwise. */
const dataKey = (node: Json): unknown =>
  isObject(node.data) ? node.data.key : undefined;

/** `object[key]` if the key is the object's own, so `toString` is not read from `Object.prototype`. */
const ownValue = (object: Json, key: string): unknown =>
  Object.hasOwn(object, key) ? object[key] : undefined;

export interface DiffOptions {
  /**
   * The key that tells a list's nodes apart, beside their `type`: two nodes
   * with different keys are never diffed into each other. Defaults to
   * `node.data.key`.
   */
  key?: (node: Json) => unknown;
}

/**
 * The size of `value` as JSON when it is at most `limit`, otherwise any
 * number above `limit`: walks only as far as it needs to.
 */
const jsonSizeAtMost = (value: unknown, limit: number): number => {
  let size = 0;
  const walk = (v: unknown): boolean => {
    if (size > limit) return false;
    if (typeof v === "string") {
      size += v.length + 2;
      if (size <= limit) size += JSON.stringify(v).length - v.length - 2;
    } else if (Array.isArray(v)) {
      size += 1 + Math.max(v.length, 1);
      for (const item of v) if (!walk(item ?? null)) return false;
    } else if (isObject(v)) {
      size += 1;
      for (const key in v) {
        if (v[key] === undefined) continue;
        size += JSON.stringify(key).length + 2;
        if (!walk(v[key])) return false;
      }
      size += 1;
    } else {
      size += String(v).length;
    }
    return size <= limit;
  };
  walk(value);
  return size;
};

/**
 * The statepatch operations that turn `from` into `to`, as few and as small
 * as it finds:
 *
 * - text that grows at its end is one `add` at the end of the string;
 * - a list that grows at its end (children, `data.tokens`) gets one `add` per
 *   new item at the end;
 * - nodes are matched by `type` and `data.key` (or `options.key`), so an inserted or removed
 *   child shifts its siblings instead of rewriting them;
 * - a changed node is diffed field by field, unless replacing it whole is
 *   smaller; a node that only grows at its ends is never replaced.
 *
 * Objects and lists `from` and `to` share are skipped by identity, so diffing
 * successive snapshots that share their unchanged subtrees costs about the
 * changed part. `applyStatepatch(from, diffTrees(from, to))` deeply
 * equals `to`.
 */
export function diffTrees(
  from: unknown,
  to: unknown,
  { key: keyOf = dataKey }: DiffOptions = {},
): StatepatchOp[] {
  /** Whether two list items are the same node, so it is diffed in place rather than replaced. */
  const sameItem = (a: unknown, b: unknown): boolean => {
    if (a === b) return true;
    if (Array.isArray(a) || Array.isArray(b))
      return Array.isArray(a) && Array.isArray(b);
    if (!isObject(a) || !isObject(b)) return false;
    return a.type === b.type && keyOf(a) === keyOf(b);
  };

  const ops: StatepatchOp[] = [];
  // Operations other than appends so far: a branch whose changes are all
  // appends is never replaced whole.
  let rewrites = 0;
  const emit = (op: StatepatchOp, append = false) => {
    ops.push(op);
    if (!append) rewrites++;
    return JSON.stringify(op).length;
  };
  const replace = (path: StatepatchPath, value: unknown) =>
    emit({ op: "replace", path, value });

  /** Emits the operations at `path` and returns their size as JSON. */
  const diff = (a: unknown, b: unknown, path: (string | number)[]): number => {
    if (a === b) return 0;
    if (typeof a === "string" && typeof b === "string") {
      if (!b.startsWith(a)) return replace(path, b);
      return emit(
        {
          op: "add",
          path: [...path, codePointLength(a)],
          value: b.slice(a.length),
        },
        true,
      );
    }
    const arrays = Array.isArray(a) && Array.isArray(b);
    const objects =
      isObject(a) && isObject(b) && a.type === b.type && keyOf(a) === keyOf(b);
    if (!arrays && !objects) return replace(path, b ?? null);
    const mark = ops.length;
    const rewritesBefore = rewrites;
    const size = arrays
      ? diffList(a as unknown[], b as unknown[], path)
      : diffObject(a as Json, b as Json, path);
    if (path.length === 0 || rewrites === rewritesBefore) return size;
    // `{"op":"replace","path":…,"value":…}` around the path and the value.
    const whole = jsonSizeAtMost(b, size) + JSON.stringify(path).length + 32;
    if (whole >= size) return size;
    ops.length = mark;
    return replace(path, b);
  };

  const diffObject = (a: Json, b: Json, path: (string | number)[]) => {
    let size = 0;
    for (const key in a)
      if (a[key] !== undefined && ownValue(b, key) === undefined)
        size += emit({ op: "remove", path: [...path, key] });
    for (const key in b) {
      if (b[key] === undefined) continue;
      const before = ownValue(a, key);
      size +=
        before === undefined
          ? replace([...path, key], b[key])
          : diff(before, b[key], [...path, key]);
    }
    return size;
  };

  const diffList = (a: unknown[], b: unknown[], path: (string | number)[]) => {
    const shorter = Math.min(a.length, b.length);
    let prefix = 0;
    while (prefix < shorter && sameItem(a[prefix], b[prefix])) prefix++;
    let suffix = 0;
    while (
      suffix < shorter - prefix &&
      sameItem(a[a.length - 1 - suffix], b[b.length - 1 - suffix])
    )
      suffix++;

    let size = 0;
    for (let i = 0; i < prefix; i++) size += diff(a[i], b[i], [...path, i]);
    const removed = a.length - prefix - suffix;
    const added = b.length - prefix - suffix;
    const paired = Math.min(removed, added);
    for (let i = prefix; i < prefix + paired; i++)
      size += replace([...path, i], b[i] ?? null);
    for (let i = paired; i < removed; i++)
      size += emit({ op: "remove", path: [...path, prefix + paired] });
    for (let i = prefix + paired; i < prefix + added; i++)
      size += emit(
        { op: "add", path: [...path, i], value: b[i] ?? null },
        suffix === 0,
      );
    for (let i = 0; i < suffix; i++) {
      const at = b.length - suffix + i;
      size += diff(a[a.length - suffix + i], b[at], [...path, at]);
    }
    return size;
  };

  diff(from, to, []);
  return ops;
}
