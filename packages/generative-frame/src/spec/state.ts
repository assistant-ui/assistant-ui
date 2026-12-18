import {
  getAtPointer,
  joinPointer,
  parsePointer,
  writeAtPointer,
  type WriteBatch,
} from "./pointer";

export type StateListener = (state: Record<string, unknown>) => void;

/** A value written at a JSON Pointer with `set`: an optional mode marks a replacement, and optional array-parent paths keep the shape of arrays the write went through. */
export type SpecStateWrite = readonly [
  path: string,
  value: unknown,
  mode?: "add" | "replace",
  arrayParents?: readonly string[],
];

/** A small state container for spec expressions and `setState` actions. */
export type SpecStateStore = {
  getState(): Record<string, unknown>;
  /** The value at a JSON Pointer, or undefined. */
  get(path: string): unknown;
  /** Writes at a JSON Pointer, creating missing parent objects. Defaults to add (inserting at array indices); replace updates an existing array item. */
  set(path: string, value: unknown, mode?: "add" | "replace"): void;
  /**
   * Replaces the base state, typically the spec's `state` as it streams in,
   * and re-applies every `set` made so far on top of it, so model updates
   * never discard what the user already changed.
   */
  seed(state: Record<string, unknown>): void;
  subscribe(listener: StateListener): () => void;
};

const normalize = (path: string) =>
  path === "" || path.startsWith("/") ? path : `/${path}`;

/** What `set` has written, one node per path token: the revision of the last write at this exact path, the revision of the last write anywhere below it, and the nodes one token further down. */
type WrittenPaths = {
  at: number;
  below: number;
  children: Map<string, WrittenPaths>;
};

const createWrittenPaths = (): WrittenPaths => ({
  at: 0,
  below: 0,
  children: new Map(),
});

const setRevisions = new WeakMap<
  SpecStateStore,
  { revision: number; written: WrittenPaths }
>();

const markWritten = (root: WrittenPaths, path: string, revision: number) => {
  let node = root;
  for (const token of parsePointer(path)) {
    node.below = revision;
    let child = node.children.get(token);
    if (!child) {
      child = createWrittenPaths();
      node.children.set(token, child);
    }
    node = child;
  }
  node.at = revision;
};

export function getStateStoreRevision(
  store: SpecStateStore,
): number | undefined {
  return setRevisions.get(store)?.revision;
}

export function wasStateStorePathWrittenSince(
  store: SpecStateStore,
  path: string,
  revision: number,
): boolean {
  let node = setRevisions.get(store)?.written;
  if (!node) return false;
  // A write matters to a watch when it landed on the watched path, on one of its ancestors or somewhere under it; one walk along the watched path finds all three, whatever the number of paths written.
  for (const token of parsePointer(normalize(path))) {
    if (node.at > revision) return true;
    node = node.children.get(token);
    if (!node) return false;
  }
  return node.at > revision || node.below > revision;
}

/** One path of the write log: `held` lists the writes that a replacement at this path removes, together with all writes under `below`, whose keys are the next token of the path. */
type WriteNode = { held: SpecStateWrite[]; below: Map<string, WriteNode> };

const createWriteNode = (): WriteNode => ({ held: [], below: new Map() });

const takeBelow = (node: WriteNode) => {
  const taken: SpecStateWrite[] = [];
  const pending = [...node.below.values()];
  node.below = new Map();
  for (let next = pending.pop(); next; next = pending.pop()) {
    for (const write of next.held) taken.push(write);
    for (const child of next.below.values()) pending.push(child);
  }
  return taken;
};

export type StateStoreOptions = {
  /** Writes to apply over the initial state and keep, such as changes saved from an earlier session. One that no longer applies is dropped. */
  writes?: readonly SpecStateWrite[];
};

export function createStateStore(
  initial: Record<string, unknown> = {},
  options: StateStoreOptions = {},
): SpecStateStore & {
  /**
   * The writes `seed` re-applies, oldest first, as `[path, value]`, `[path, value, "replace"]`, or, for a write that went through an array, `[path, value, mode, arrayParents]`, whose array-parent paths recreate those arrays when the write is replayed without them: what to save to restore the user's changes later. A write that replaces a value drops earlier writes at its path and below it, except those made before an insert at an index of an array on its path, which may have moved them to another item; one that inserts into an array, at an index or at `-`, keeps them, so replaying the list in order gives the same state. The array is replaced, never mutated, when it changes.
   */
  writes(): readonly SpecStateWrite[];
} {
  let base = initial;
  let state = initial;
  // The writes live in `log` in the order they were made, and `root` is a tree over their paths that lets a write reach the ones it replaces without going through the others.
  const log = new Set<SpecStateWrite>();
  let logged: readonly SpecStateWrite[] | undefined;
  let root = createWriteNode();
  const shifting = new WeakSet<SpecStateWrite>();
  const listeners = new Set<StateListener>();

  const arrayParentsAt = (target: Record<string, unknown>, path: string) => {
    const tokens = parsePointer(path);
    const parents: string[] = [];
    // The target is descended once and only as far as it reaches, since looking every prefix up from the root is quadratic in the length of the path.
    let current: unknown = target;
    for (const [index, token] of tokens.entries()) {
      if (current === undefined) break;
      if (Array.isArray(current)) {
        parents.push(joinPointer(tokens.slice(0, index)));
      }
      current = getAtPointer(current, [token]);
    }
    return parents;
  };

  const parentOf = (path: string) => path.slice(0, path.lastIndexOf("/"));

  const apply = (
    target: Record<string, unknown>,
    path: string,
    value: unknown,
    mode: "add" | "replace",
    savedArrayParents: readonly string[] = [],
    batch?: WriteBatch,
  ) => {
    const arrayParents = [
      ...new Set([...savedArrayParents, ...arrayParentsAt(target, path)]),
    ];
    const parent =
      path === "" ? undefined : getAtPointer(target, parentOf(path));
    const inserted =
      mode === "add" &&
      path !== "" &&
      (Array.isArray(parent) ||
        (parent === undefined && arrayParents.includes(parentOf(path))));
    const next = writeAtPointer(
      target,
      parsePointer(path),
      mode,
      value,
      { createMissing: true },
      arrayParents,
      batch,
    ) as Record<string, unknown>;
    return { next, inserted, arrayParents };
  };

  const entryFor = (
    path: string,
    value: unknown,
    mode: "add" | "replace",
    arrayParents: readonly string[],
  ): SpecStateWrite => {
    if (arrayParents.length > 0) return [path, value, mode, arrayParents];
    return mode === "replace" ? [path, value, mode] : [path, value];
  };

  const append = (entry: SpecStateWrite, replaces: boolean) => {
    const tokens = entry[0].split("/").slice(1);
    const shifts = shifting.has(entry);
    // Inserting at an index can push the writes under its array onto a different item, so the insert and those writes are kept at the array itself, and nothing short of a write at the array or above it removes them.
    if (shifts) tokens.pop();
    let node = root;
    for (const token of tokens) {
      let child = node.below.get(token);
      if (!child) node.below.set(token, (child = createWriteNode()));
      node = child;
    }
    if (shifts) {
      for (const write of takeBelow(node)) node.held.push(write);
    } else if (replaces) {
      for (const write of takeBelow(node)) log.delete(write);
      for (const write of node.held) log.delete(write);
      node.held = [];
    }
    node.held.push(entry);
    log.add(entry);
    logged = undefined;
  };

  const record = (entry: SpecStateWrite, inserted: boolean) => {
    if (inserted && !entry[0].endsWith("/-")) shifting.add(entry);
    append(entry, !inserted);
  };

  const modeOf = (saved: unknown) => (saved === "replace" ? "replace" : "add");

  const emit = () => {
    for (const listener of [...listeners]) listener(state);
  };

  // Only the state after the last saved write is ever seen, so the writes share one batch.
  const savedBatch: WriteBatch = { copied: new WeakSet() };
  for (const [rawPath, value, saved, savedArrayParents] of options.writes ??
    []) {
    const path = normalize(rawPath);
    const mode = modeOf(saved);
    try {
      const result = apply(
        state,
        path,
        value,
        mode,
        savedArrayParents?.map(normalize),
        savedBatch,
      );
      state = result.next;
      record(entryFor(path, value, mode, result.arrayParents), result.inserted);
    } catch {}
  }

  const store: SpecStateStore & { writes(): readonly SpecStateWrite[] } = {
    getState: () => state,
    get: (path) => getAtPointer(state, normalize(path)),
    set(rawPath, value, mode = "add") {
      const path = normalize(rawPath);
      const result = apply(state, path, value, mode);
      record(entryFor(path, value, mode, result.arrayParents), result.inserted);
      state = result.next;
      const revisions = setRevisions.get(store)!;
      markWritten(
        revisions.written,
        result.inserted ? parentOf(path) : path,
        ++revisions.revision,
      );
      emit();
    },
    writes: () => (logged ??= [...log]),
    seed(next) {
      if (next === base) return;
      base = next;
      let merged = next;
      let changed = false;
      const applied: SpecStateWrite[] = [];
      const batch: WriteBatch = { copied: new WeakSet() };
      for (const write of log) {
        const [path, value, saved, savedArrayParents] = write;
        const mode = modeOf(saved);
        try {
          const result = apply(
            merged,
            path,
            value,
            mode,
            savedArrayParents,
            batch,
          );
          merged = result.next;
          if (result.arrayParents.length === (savedArrayParents?.length ?? 0)) {
            applied.push(write);
            continue;
          }
          const entry = entryFor(path, value, mode, result.arrayParents);
          if (shifting.has(write)) shifting.add(entry);
          applied.push(entry);
          changed = true;
        } catch {
          changed = true;
        }
      }
      if (changed) {
        log.clear();
        root = createWriteNode();
        for (const write of applied) append(write, false);
        logged = applied;
      }
      state = merged;
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  setRevisions.set(store, { revision: 0, written: createWrittenPaths() });
  return store;
}
