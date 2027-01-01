"use client";

import { useSyncExternalStore } from "react";
import type { MemoryChip } from "@/components/assistant-ui/elements/memory-chips";

const STORAGE_KEY = "memory-demo:facts";
const EMPTY: readonly MemoryChip[] = [];

const load = (): readonly MemoryChip[] => {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "[]",
    );
    if (!Array.isArray(saved)) return EMPTY;
    return saved
      .filter((text): text is string => typeof text === "string")
      .map((text) => ({ id: crypto.randomUUID(), text, change: "existing" }));
  } catch {
    return EMPTY;
  }
};

let memories: readonly MemoryChip[] | undefined;
const listeners = new Set<() => void>();

export const getMemories = () => (memories ??= load());

const setMemories = (next: readonly MemoryChip[]) => {
  memories = next;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(next.map((chip) => chip.text)),
    );
  } catch {
    // Without storage the memories last until the page closes.
  }
  for (const listener of listeners) listener();
};

export const remember = (facts: readonly string[]) => {
  const known = new Set(getMemories().map((chip) => chip.text.toLowerCase()));
  const added = facts.filter((fact) => {
    const key = fact.toLowerCase();
    return !known.has(key) && known.add(key);
  });
  if (added.length === 0) return;
  setMemories([
    ...getMemories().map((chip) => ({ ...chip, change: "existing" as const })),
    ...added.map((text) => ({
      id: crypto.randomUUID(),
      text,
      change: "added" as const,
    })),
  ]);
};

export const forget = (id: string) =>
  setMemories(getMemories().filter((chip) => chip.id !== id));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useMemories = () =>
  useSyncExternalStore(subscribe, getMemories, () => EMPTY);
