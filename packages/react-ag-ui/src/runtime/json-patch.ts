import jsonpatch, { type CopyOperation, type Operation } from "fast-json-patch";

/** Ceiling, in characters of JSON, on a document plus the patch applied to it once that patch contains a `copy`. A `copy` costs a few dozen bytes on the wire whatever it duplicates, and one that copies a value into itself doubles it, so the length of a patch says nothing about the size of its result. */
const MAX_COPY_RESULT_LENGTH = 1_000_000;

class JsonPatchCopyLimitError extends Error {
  constructor() {
    super(
      `JSON Patch copies past ${MAX_COPY_RESULT_LENGTH} characters of JSON`,
    );
    this.name = "JsonPatchCopyLimitError";
  }
}

const isCopy = (operation: unknown): operation is CopyOperation =>
  (operation as Operation | null)?.op === "copy";

const jsonLength = (value: unknown) => JSON.stringify(value)?.length ?? 0;

const copiedLength = (document: unknown, from: string) => {
  try {
    return jsonLength(jsonpatch.getValueByPointer(document, from));
  } catch {
    // A pointer that does not resolve is left for applyOperation to report.
    return 0;
  }
};

/** Applies a JSON Patch received from an agent to a copy of `document`; neither argument is modified. Throws when an operation is invalid or when the patch copies past the limit. */
export const applyJsonPatch = (
  document: unknown,
  patch: readonly unknown[],
): unknown => {
  // fast-json-patch places an operation's value in the document by reference, so the operations that follow it in the same patch would otherwise write into the event.
  const operations = jsonpatch.deepClone(patch) as Operation[];
  let result: unknown = jsonpatch.deepClone(document);
  let length = operations.some(isCopy) ? jsonLength([result, operations]) : 0;
  operations.forEach((operation, index) => {
    if (isCopy(operation)) {
      length += copiedLength(result, operation.from);
      if (length > MAX_COPY_RESULT_LENGTH) throw new JsonPatchCopyLimitError();
    }
    result = jsonpatch.applyOperation(
      result,
      operation,
      /* validateOperation */ true,
      /* mutateDocument */ true,
      /* banPrototypeModifications */ true,
      index,
    ).newDocument;
  });
  return result;
};

/** Whether `applyJsonPatch` would reject `patch` on `document` because of what it copies. */
export const exceedsJsonPatchCopyLimit = (
  document: unknown,
  patch: unknown,
): boolean => {
  if (!Array.isArray(patch) || !patch.some(isCopy)) return false;
  try {
    applyJsonPatch(document, patch);
    return false;
  } catch (error) {
    return error instanceof JsonPatchCopyLimitError;
  }
};
