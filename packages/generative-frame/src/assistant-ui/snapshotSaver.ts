const SAVE_DELAY_MS = 500;

/** The most characters of JSON a snapshot may come to, the same limit a widget's state has. Every value is counted as one character plus the length of its property name and of its text, which is at most what it occupies in the JSON, and an object that appears in several places is counted at each of them, just as it is written out at each, so the work of saving has a ceiling no matter how the snapshot shares objects. */
const MAX_SNAPSHOT_LENGTH = 1_000_000;

/** The snapshot as JSON only when it is plain JSON throughout and counts no more than `MAX_SNAPSHOT_LENGTH`, since `JSON.stringify` quietly turns `NaN`, `undefined`, and class instances into other values, which would compare equal to a different snapshot and restore something else. */
const serialize = (snapshot: unknown): string | undefined => {
  let budget = MAX_SNAPSHOT_LENGTH;
  try {
    return JSON.stringify(
      snapshot,
      function (this: Record<string, unknown>, key: string, value: unknown) {
        const raw = this[key];
        budget -=
          1 +
          (Array.isArray(this) ? 0 : key.length) +
          (typeof raw === "string" ? raw.length : 0);
        if (budget < 0) throw new RangeError("Snapshot is too large");
        if (
          raw === null ||
          typeof raw === "string" ||
          typeof raw === "boolean" ||
          (typeof raw === "number" && Number.isFinite(raw))
        )
          return value;
        if (
          typeof raw === "object" &&
          typeof (raw as { toJSON?: unknown }).toJSON !== "function"
        ) {
          const prototype = Object.getPrototypeOf(raw);
          if (
            Array.isArray(raw)
              ? prototype === Array.prototype
              : prototype === Object.prototype || prototype === null
          )
            return value;
        }
        throw new TypeError("Not plain JSON");
      },
    );
  } catch {
    return undefined;
  }
};

export type SnapshotSaver<T> = {
  /** Saves `read()` once changes settle, if it differs from the newest entry recorded. */
  schedule(read: () => T): void;
  /** Saves a change that is still waiting now rather than after the delay. */
  flush(): void;
};

/**
 * Saves snapshots of a tool call's UI state through `record`, 500 ms after the last change and when flushed, whenever the snapshot differs from the newest entry recorded; `initial` is that entry when saving starts. One record is in flight at a time, so entries land in the order they are sent, and a change made meanwhile is saved once it settles. When the current snapshot cannot be recorded, `record(null)` marks it, so the call starts fresh on its next mount rather than from an older snapshot; a marker that fails is sent again only after a newer snapshot is tried.
 */
export function createSnapshotSaver<T>(
  initial: T,
  record: (snapshot: T | null) => unknown,
): SnapshotSaver<T> {
  let recorded = JSON.stringify(initial);
  let failed: string | undefined;
  let markerFailed = false;
  let busy = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let read: (() => T) | undefined;

  const send = (snapshot: T | null, json: string, marker: boolean) => {
    busy = true;
    let result: Promise<unknown>;
    try {
      result = Promise.resolve(record(snapshot));
    } catch (error) {
      result = Promise.reject(error);
    }
    void result
      .then(
        () => {
          recorded = json;
          if (!marker) failed = undefined;
        },
        () => {
          if (marker) markerFailed = true;
          else failed = json;
        },
      )
      .finally(() => {
        busy = false;
        if (timer === undefined) save();
      });
  };

  const save = () => {
    if (busy || !read) return;
    let snapshot: T | undefined;
    let json: string | undefined;
    try {
      snapshot = read();
      json = serialize(snapshot);
    } catch {}
    if (json === recorded) return;
    if (json !== undefined && json !== failed) {
      markerFailed = false;
      send(snapshot as T, json, false);
      return;
    }
    if (recorded !== "null" && !markerFailed) send(null, "null", true);
  };

  return {
    schedule(next) {
      read = next;
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        save();
      }, SAVE_DELAY_MS);
    },
    flush() {
      if (timer === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      save();
    },
  };
}
