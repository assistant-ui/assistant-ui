import { deepEqual } from "../json-schema";
import {
  getAtPointer,
  parsePointer,
  writeAtPointer,
  type WriteBatch,
  type WriteOptions,
} from "./pointer";
import type { PatchOperation } from "./types";

const OPS = new Set(["add", "replace", "remove", "move", "copy", "test"]);

/** Narrows an unknown value to a patch operation, or explains why it is not one. */
export function checkPatchOperation(
  value: unknown,
): { ok: true; op: PatchOperation } | { ok: false; error: string } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { ok: false, error: "a patch operation must be a JSON object" };
  }
  const op = value as Record<string, unknown>;
  if (typeof op["op"] !== "string" || !OPS.has(op["op"])) {
    return {
      ok: false,
      error: `"op" must be one of ${[...OPS].join(", ")}`,
    };
  }
  if (typeof op["path"] !== "string") {
    return { ok: false, error: '"path" must be a string' };
  }
  if (
    (op["op"] === "move" || op["op"] === "copy") &&
    typeof op["from"] !== "string"
  ) {
    return { ok: false, error: `"${op["op"]}" needs a string "from"` };
  }
  if (
    (op["op"] === "add" || op["op"] === "replace" || op["op"] === "test") &&
    !("value" in op)
  ) {
    return { ok: false, error: `"${op["op"]}" needs a "value"` };
  }
  return { ok: true, op: op as PatchOperation };
}

/** Characters of JSON that `copy` operations may bring a document to, with what it already holds at the first of them counted in. Copying a value into itself doubles it, so a few dozen unlimited operations would exhaust memory. */
const MAX_COPY_LENGTH = 1_000_000;

/** What is left for the `copy` operations applied to one document. Empty until the first copy measures that document. */
export type CopyBudget = { remaining?: number };

/** Deep-copies a value out of `doc` and spends its length as JSON. A refused copy uses the budget up, so later ones fail without measuring their source. */
const cloneWithin = (
  value: unknown,
  doc: unknown,
  budget: CopyBudget,
): unknown => {
  budget.remaining ??= MAX_COPY_LENGTH - JSON.stringify(doc).length;
  if (budget.remaining > 0) {
    const json = JSON.stringify(value);
    if (json.length <= budget.remaining) {
      budget.remaining -= json.length;
      return JSON.parse(json);
    }
  }
  budget.remaining = 0;
  throw new Error(
    `A copy cannot grow the document past ${MAX_COPY_LENGTH} characters of JSON`,
  );
};

/**
 * Applies one RFC 6902 operation and returns the new document; the input is
 * not mutated and unchanged branches are shared. Throws when the operation
 * cannot apply. With `createMissing`, `add` and `replace` create missing
 * parent objects, which streaming relies on for paths like `/state/a/b`.
 * With a `batch`, the containers its earlier operations copied are changed in
 * place; a `move` that throws may then already have removed its value, and
 * the batch's `undo` puts it back. Operations applied to the same document
 * share one `copyBudget`, so that their copies are counted together.
 */
export function applyPatchOperation<T>(
  doc: T,
  operation: PatchOperation,
  options: WriteOptions = {},
  batch?: WriteBatch,
  copyBudget: CopyBudget = {},
): T {
  const path = parsePointer(operation.path);
  switch (operation.op) {
    case "add":
      return writeAtPointer(
        doc,
        path,
        "add",
        operation.value,
        options,
        [],
        batch,
      ) as T;
    case "replace":
      return writeAtPointer(
        doc,
        path,
        "replace",
        operation.value,
        options,
        [],
        batch,
      ) as T;
    case "remove":
      return writeAtPointer(doc, path, "remove", undefined, {}, [], batch) as T;
    case "move": {
      const from = parsePointer(operation.from);
      if (
        from.length < path.length &&
        from.every((token, index) => path[index] === token)
      ) {
        throw new Error("Cannot move a value into one of its own children");
      }
      const value = getAtPointer(doc, from);
      if (value === undefined) {
        throw new Error(`Nothing to move at "${operation.from}"`);
      }
      const removed = writeAtPointer(
        doc,
        from,
        "remove",
        undefined,
        {},
        [],
        batch,
      );
      return writeAtPointer(
        removed,
        path,
        "add",
        value,
        options,
        [],
        batch,
      ) as T;
    }
    case "copy": {
      const value = getAtPointer(doc, operation.from);
      if (value === undefined) {
        throw new Error(`Nothing to copy at "${operation.from}"`);
      }
      return writeAtPointer(
        doc,
        path,
        "add",
        cloneWithin(value, doc, copyBudget),
        options,
        [],
        batch,
      ) as T;
    }
    case "test":
      if (!deepEqual(getAtPointer(doc, path), operation.value)) {
        throw new Error(`Test failed at "${operation.path}"`);
      }
      return doc;
  }
}

/** Applies operations in order; throws on the first one that fails. */
export function applyPatch<T>(
  doc: T,
  operations: readonly PatchOperation[],
  options: WriteOptions = {},
): T {
  // Only the last document leaves this call, so its operations share one batch.
  const batch: WriteBatch = { copied: new WeakSet() };
  const copyBudget: CopyBudget = {};
  return operations.reduce(
    (current, operation) =>
      applyPatchOperation(current, operation, options, batch, copyBudget),
    doc,
  );
}
