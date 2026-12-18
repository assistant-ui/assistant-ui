/** Splits a JSON Pointer (RFC 6901) into unescaped tokens. `""` is the whole document. */
export function parsePointer(pointer: string): string[] {
  if (pointer === "") return [];
  if (!pointer.startsWith("/")) {
    throw new Error(`Invalid JSON Pointer "${pointer}": must start with "/"`);
  }
  return pointer
    .slice(1)
    .split("/")
    .map((token) => token.replace(/~1/g, "/").replace(/~0/g, "~"));
}

export const escapePointerToken = (token: string | number): string =>
  String(token).replace(/~/g, "~0").replace(/\//g, "~1");

export const joinPointer = (tokens: readonly (string | number)[]): string =>
  tokens.map((token) => `/${escapePointerToken(token)}`).join("");

const isContainer = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const ARRAY_INDEX = /^(0|[1-9]\d*)$/;

/** Reads the value at a pointer, or `undefined` when any step is missing. */
export function getAtPointer(
  doc: unknown,
  pointer: string | string[],
): unknown {
  const tokens = typeof pointer === "string" ? parsePointer(pointer) : pointer;
  let current = doc;
  for (const token of tokens) {
    if (Array.isArray(current)) {
      if (!ARRAY_INDEX.test(token) || !Object.hasOwn(current, token)) {
        return undefined;
      }
      current = current[Number(token)];
    } else if (isContainer(current)) {
      if (!Object.hasOwn(current, token)) return undefined;
      current = current[token];
    } else {
      return undefined;
    }
  }
  return current;
}

export type WriteMode = "add" | "replace" | "remove";

export type WriteOptions = {
  /** Create missing intermediate objects instead of failing. */
  createMissing?: boolean;
};

/** Keys a spec may not write or name, since they reach an object's prototype. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** The longest path a write descends, since each level costs a recursive call and, with `createMissing`, a freshly created object. */
const MAX_WRITE_DEPTH = 256;

/**
 * The copies a run of consecutive writes has made so far. The documents
 * between the writes of one run are never seen by anyone, so a later write of
 * the run changes those copies in place; a fresh copy of a container for each
 * write through it costs the number of writes times the container's size.
 */
export type WriteBatch = {
  readonly copied: WeakSet<object>;
  /** Receives one step per write that takes it back, oldest first, for a caller that may still reject a write. */
  readonly undo?: (() => void)[];
};

const setOwn = (record: Record<string, unknown>, key: string, value: unknown) =>
  Object.defineProperty(record, key, {
    value,
    enumerable: true,
    configurable: true,
    writable: true,
  });

/** The container a write may change: `doc` itself when it is one of the batch's copies, otherwise a new copy, which the batch then remembers. */
export function writableCopy<T extends object>(
  doc: T,
  batch: WriteBatch | undefined,
): T {
  if (batch?.copied.has(doc)) return doc;
  const copy = (Array.isArray(doc) ? doc.slice() : { ...doc }) as T;
  batch?.copied.add(copy);
  return copy;
}

/**
 * Returns a copy of `doc` with the value at `tokens` added, replaced, or
 * removed. Containers along the path are copied; everything else is shared.
 * With a `batch`, a container that an earlier write of the batch copied is
 * changed in place instead. A write that throws has copied and changed nothing.
 */
export function writeAtPointer(
  doc: unknown,
  tokens: readonly string[],
  mode: WriteMode,
  value?: unknown,
  options: WriteOptions = {},
  arrayParents: readonly string[] = [],
  batch?: WriteBatch,
): unknown {
  if (tokens.length > MAX_WRITE_DEPTH) {
    throw new Error(`Path exceeds ${MAX_WRITE_DEPTH} levels of nesting`);
  }
  return writeAtPointerAt(
    doc,
    tokens,
    mode,
    value,
    options,
    arrayParents,
    0,
    batch,
  );
}

function writeAtPointerAt(
  doc: unknown,
  tokens: readonly string[],
  mode: WriteMode,
  value: unknown,
  options: WriteOptions,
  arrayParents: readonly string[],
  depth: number,
  batch: WriteBatch | undefined,
): unknown {
  if (depth === tokens.length) {
    if (mode === "remove") throw new Error("Cannot remove the whole document");
    return value;
  }
  // The token is read by index from the one path array, since a per-level copy of the remaining tokens is held until the recursion unwinds.
  const token = tokens[depth]!;
  if (FORBIDDEN_KEYS.has(token))
    throw new Error(`Forbidden path token "${token}"`);
  const last = depth === tokens.length - 1;

  if (Array.isArray(doc)) {
    if (token === "-") {
      if (!last || mode !== "add") {
        throw new Error('"-" can only be the last token of an add');
      }
      const copy = writableCopy(doc, batch);
      copy.push(value);
      batch?.undo?.push(() => copy.pop());
      return copy;
    }
    if (!ARRAY_INDEX.test(token)) {
      throw new Error(`"${token}" is not an array index`);
    }
    const index = Number(token);
    if (last) {
      if (mode === "add") {
        if (index > doc.length) {
          throw new Error(`Index ${index} is out of bounds`);
        }
        const copy = writableCopy(doc, batch);
        copy.splice(index, 0, value);
        batch?.undo?.push(() => copy.splice(index, 1));
        return copy;
      }
      if (index >= doc.length) {
        throw new Error(`Index ${index} is out of bounds`);
      }
      const copy = writableCopy(doc, batch);
      const previous = copy[index];
      if (mode === "remove") {
        copy.splice(index, 1);
        batch?.undo?.push(() => copy.splice(index, 0, previous));
      } else {
        copy[index] = value;
        batch?.undo?.push(() => {
          copy[index] = previous;
        });
      }
      return copy;
    }
    if (index >= doc.length) throw new Error(`Index ${index} is out of bounds`);
    const previous = doc[index];
    const child = writeAtPointerAt(
      previous,
      tokens,
      mode,
      value,
      options,
      arrayParents,
      depth + 1,
      batch,
    );
    const copy = writableCopy(doc, batch);
    copy[index] = child;
    // The item's copy is left where it is, so that the next write finds it in the batch; only an item this write created is taken back.
    if (!isContainer(previous)) {
      batch?.undo?.push(() => {
        copy[index] = previous;
      });
    }
    return copy;
  }

  if (!isContainer(doc)) {
    if (options.createMissing && doc === undefined && mode !== "remove") {
      // An array the write went through is recreated as one, so `-` and its indices do not become object keys; an index it does not have still fails, so no item appears that the user never wrote.
      return writeAtPointerAt(
        arrayParents.includes(joinPointer(tokens.slice(0, depth))) ? [] : {},
        tokens,
        mode,
        value,
        options,
        arrayParents,
        depth,
        batch,
      );
    }
    throw new Error(`Path segment "${token}" does not exist`);
  }

  const had = Object.hasOwn(doc, token);
  const previous = doc[token];
  const restore = (copy: Record<string, unknown>) => {
    if (had) setOwn(copy, token, previous);
    // Removes only an own property, so even a "__proto__" token leaves the prototype alone.
    else Reflect.deleteProperty(copy, token);
  };
  if (last) {
    if (mode === "remove" || (mode === "replace" && !options.createMissing)) {
      if (!had) {
        throw new Error(`Path segment "${token}" does not exist`);
      }
    }
    const copy = writableCopy(doc, batch);
    if (mode === "remove") delete copy[token];
    else setOwn(copy, token, value);
    batch?.undo?.push(() => restore(copy));
    return copy;
  }
  if (!had && !options.createMissing) {
    throw new Error(`Path segment "${token}" does not exist`);
  }
  const child = writeAtPointerAt(
    previous,
    tokens,
    mode,
    value,
    options,
    arrayParents,
    depth + 1,
    batch,
  );
  const copy = writableCopy(doc, batch);
  setOwn(copy, token, child);
  // The child's copy is left where it is, so that the next write finds it in the batch; only a child this write created is taken back.
  if (!isContainer(previous)) batch?.undo?.push(() => restore(copy));
  return copy;
}
