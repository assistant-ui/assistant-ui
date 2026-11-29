import { useSyncExternalStore } from "react";

export type Memory = { id: string; text: string };

const STORAGE_KEY = "memory-block";

type State = {
  memories: readonly Memory[];
  /** Saved or changed during this visit, drawn as new in the panel. */
  fresh: ReadonlySet<string>;
};

const EMPTY: State = { memories: [], fresh: new Set() };

let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded) return;
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (Array.isArray(saved))
      state = {
        ...state,
        memories: saved.filter(
          (entry): entry is Memory =>
            typeof entry?.id === "string" && typeof entry?.text === "string",
        ),
      };
  } catch {
    // Storage can be blocked; the memories then last until the page closes.
  }
}

function commit(next: State) {
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next.memories));
  } catch {
    // Same as above: kept in memory only.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  listener();
  return () => listeners.delete(listener);
}

export function useMemories() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => EMPTY,
  );
}

export function getMemories() {
  load();
  return state.memories;
}

const mintId = () => `m${Math.random().toString(36).slice(2, 8)}`;

export type SavedMemory = Memory & { change: "added" | "updated" };

/** Adds each fact, or rewrites the one it names in `replaces`. */
export function saveMemories(
  entries: readonly { text: string; replaces?: string | undefined }[],
): SavedMemory[] {
  load();
  const memories = [...state.memories];
  const fresh = new Set(state.fresh);
  const saved = entries.map((entry): SavedMemory => {
    const index = entry.replaces
      ? memories.findIndex((memory) => memory.id === entry.replaces)
      : -1;
    if (index !== -1) {
      const memory = { id: memories[index]!.id, text: entry.text };
      memories[index] = memory;
      fresh.add(memory.id);
      return { ...memory, change: "updated" };
    }
    const memory = { id: mintId(), text: entry.text };
    memories.push(memory);
    fresh.add(memory.id);
    return { ...memory, change: "added" };
  });
  commit({ memories, fresh });
  return saved;
}

export function forgetMemories(ids: readonly string[]): Memory[] {
  load();
  const forgotten = state.memories.filter((memory) => ids.includes(memory.id));
  commit({
    memories: state.memories.filter((memory) => !ids.includes(memory.id)),
    fresh: state.fresh,
  });
  return forgotten;
}

export function forgetAll() {
  commit(EMPTY);
}
