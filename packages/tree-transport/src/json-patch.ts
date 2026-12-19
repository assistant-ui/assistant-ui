import {
  applyStatepatch,
  type StatepatchOp,
  type StatepatchPath,
} from "unist-util-statepatch";

/** An RFC 6902 operation, as AG-UI's STATE_DELTA carries them. */
export type JsonPatchOp =
  | { op: "add" | "replace" | "test"; path: string; value: unknown }
  | { op: "remove"; path: string }
  | { op: "move" | "copy"; path: string; from: string };

const unescape = (s: string) => s.replace(/~1/g, "/").replace(/~0/g, "~");
const escape = (s: string | number) =>
  String(s).replace(/~/g, "~0").replace(/\//g, "~1");

const toPointer = (path: StatepatchPath) =>
  path.map((s) => `/${escape(s)}`).join("");

const at = (doc: unknown, path: StatepatchPath): unknown => {
  let value = doc;
  for (const seg of path)
    value = (value as Record<string | number, unknown>)[seg];
  return value;
};

/** A pointer as a statepatch path into `doc`: list indexes as numbers, `-` as the list's length. */
const resolve = (doc: unknown, pointer: string): StatepatchPath => {
  if (pointer === "") return [];
  const out: (string | number)[] = [];
  let value = doc;
  for (const raw of pointer.slice(1).split("/")) {
    const seg = unescape(raw);
    if (Array.isArray(value)) {
      const index = seg === "-" ? value.length : Number(seg);
      out.push(index);
      value = value[index];
    } else {
      out.push(seg);
      value = (value as Record<string, unknown> | undefined)?.[seg];
    }
  }
  return out;
};

const isListItem = (doc: unknown, path: StatepatchPath) =>
  path.length > 0 && Array.isArray(at(doc, path.slice(0, -1)));

/**
 * JSON Patch as statepatch, applied to `doc` one operation at a time. `add`
 * into a list is statepatch's `add`; `add` to an object key and `replace` are
 * its `replace`; `remove` is `remove`; `move` and `copy` become a `remove`
 * and an insert; `test` sends nothing. Paths are prefixed with `prefix`.
 */
export function jsonPatchToStatepatch(
  doc: unknown,
  patch: readonly JsonPatchOp[],
  prefix: StatepatchPath = [],
): { ops: StatepatchOp[]; doc: unknown } {
  const ops: StatepatchOp[] = [];
  const push = (op: StatepatchOp) => {
    doc = applyStatepatch(doc, [op]);
    ops.push(op.op === "mount" ? op : { ...op, path: [...prefix, ...op.path] });
  };
  const insert = (path: StatepatchPath, value: unknown) =>
    push(
      path.length === 0
        ? { op: "replace", path, value }
        : isListItem(doc, path)
          ? { op: "add", path, value }
          : { op: "replace", path, value },
    );
  for (const op of patch) {
    switch (op.op) {
      case "add":
        insert(resolve(doc, op.path), op.value);
        break;
      case "replace":
        push({ op: "replace", path: resolve(doc, op.path), value: op.value });
        break;
      case "remove":
        push({ op: "remove", path: resolve(doc, op.path) });
        break;
      case "copy":
      case "move": {
        const from = resolve(doc, op.from);
        const value = at(doc, from);
        if (op.op === "move") push({ op: "remove", path: from });
        insert(resolve(doc, op.path), value);
        break;
      }
      case "test":
        break;
    }
  }
  return { ops, doc };
}

/**
 * The other way, for a client that speaks JSON Patch: statepatch operations
 * on `doc` as RFC 6902. Text added to a string has no JSON Patch form, so it
 * is a `replace` of the whole string.
 */
export function statepatchToJsonPatch(
  doc: unknown,
  ops: readonly StatepatchOp[],
): { patch: JsonPatchOp[]; doc: unknown } {
  const patch: JsonPatchOp[] = [];
  for (const op of ops) {
    if (op.op === "mount") {
      patch.push({ op: "replace", path: "", value: op.value });
      doc = op.value;
      continue;
    }
    const parent =
      op.path.length === 0 ? undefined : at(doc, op.path.slice(0, -1));
    const next = applyStatepatch(doc, [op]);
    if (op.op === "add" && typeof parent === "string") {
      const owner = op.path.slice(0, -1);
      patch.push({
        op: "replace",
        path: toPointer(owner),
        value: at(next, owner),
      });
    } else if (op.op === "add") {
      patch.push({ op: "add", path: toPointer(op.path), value: op.value });
    } else if (op.op === "replace") {
      patch.push({
        op: Array.isArray(parent) || op.path.length === 0 ? "replace" : "add",
        path: toPointer(op.path),
        value: op.value,
      });
    } else {
      patch.push({ op: "remove", path: toPointer(op.path) });
    }
    doc = next;
  }
  return { patch, doc };
}
