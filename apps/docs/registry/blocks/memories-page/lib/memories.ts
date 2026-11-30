import { useEffect, useMemo } from "react";
import { createStore, useStore } from "@/registry/blocks/full-chat/lib/store";

export interface MemorySource {
  chatId?: string;
  title?: string;
}

export interface Memory {
  id: string;
  text: string;
  /** Milliseconds since the epoch. */
  createdAt: number;
  source?: MemorySource;
}

/** A sample memory, dated relative to the day it is seeded. */
export interface SeedMemory {
  text: string;
  daysAgo: number;
  source?: MemorySource;
}

const KEY = "fullchat.memories";

interface State {
  loaded: boolean;
  memories: readonly Memory[];
}

export const memories = createStore<State>({ loaded: false, memories: [] });

const normalize = (text: string) => text.trim().replace(/\s+/g, " ");
const sameText = (a: string, b: string) =>
  normalize(a).toLowerCase() === normalize(b).toLowerCase();
const mintId = () => `mem-${Math.random().toString(36).slice(2, 10)}`;

function isMemory(value: unknown): value is Memory {
  const entry = value as Partial<Memory> | null;
  return (
    typeof entry?.id === "string" &&
    typeof entry.text === "string" &&
    typeof entry.createdAt === "number"
  );
}

function read(): Memory[] | null {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved === null) return null;
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed.filter(isMemory) : [];
  } catch {
    return [];
  }
}

function write(list: readonly Memory[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Private windows can refuse storage; the memories then last for this visit.
  }
}

function commit(update: (list: readonly Memory[]) => readonly Memory[]) {
  loadMemories();
  const next = update(memories.get().memories);
  write(next);
  memories.set({ loaded: true, memories: next });
}

/**
 * Reads saved memories once the page is in the browser. `seed` shows only
 * while nothing was ever saved, and is saved only once the person changes
 * the list, so sample memories never reach another page on the same site.
 */
export function loadMemories(seed?: readonly SeedMemory[]) {
  if (typeof window === "undefined" || memories.get().loaded) return;
  const saved = read();
  if (saved === null && seed && seed.length > 0) {
    const now = Date.now();
    const seeded = seed.map((entry, index): Memory => ({
      id: mintId(),
      text: normalize(entry.text),
      createdAt: now - entry.daysAgo * 86_400_000 - index,
      ...(entry.source ? { source: entry.source } : {}),
    }));
    memories.set({ loaded: true, memories: seeded });
    return;
  }
  memories.set({ loaded: true, memories: saved ?? [] });
}

/** Saves each new fact, skipping any the store already holds. Returns the ones added. */
export function rememberFacts(
  texts: readonly string[],
  source?: MemorySource,
): Memory[] {
  const added: Memory[] = [];
  commit((list) => {
    const now = Date.now();
    for (const raw of texts) {
      const text = normalize(raw);
      if (!text) continue;
      if ([...list, ...added].some((memory) => sameText(memory.text, text)))
        continue;
      added.push({
        id: mintId(),
        text,
        createdAt: now + added.length,
        ...(source ? { source } : {}),
      });
    }
    return added.length > 0 ? [...list, ...added] : list;
  });
  return added;
}

/** Rewrites a memory's text; an empty text leaves it as it was. */
export function updateMemory(id: string, text: string) {
  const next = normalize(text);
  if (!next) return;
  commit((list) =>
    list.map((memory) =>
      memory.id === id ? { ...memory, text: next } : memory,
    ),
  );
}

export function forgetMemory(id: string) {
  commit((list) => list.filter((memory) => memory.id !== id));
}

export function forgetAll() {
  commit(() => []);
}

/** Every memory, newest first. */
export function useMemories(): readonly Memory[] {
  useEffect(() => loadMemories(), []);
  const list = useStore(memories).memories;
  return useMemo(
    () => [...list].sort((a, b) => b.createdAt - a.createdAt),
    [list],
  );
}

/** False until saved memories have been read, so a page can hold its empty state. */
export const useMemoriesLoaded = () => useStore(memories).loaded;
