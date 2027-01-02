"use client";

import { useSyncExternalStore } from "react";
import type { MemoryChip } from "@/components/assistant-ui/elements/memory-chips";

const STORAGE_KEY = "memory-demo:facts";
const MAX_FACTS = 50;
const MAX_LENGTH = 200;
const EMPTY: readonly MemoryChip[] = [];

let memories = EMPTY;
let loaded = false;
// Keep only this tab's additions. A snapshot could resurrect a fact deleted elsewhere.
let pending: readonly string[] = [];
let deleteFailed = false;
const listeners = new Set<() => void>();

const toChips = (
  facts: readonly string[],
  added: ReadonlySet<string>,
): readonly MemoryChip[] =>
  facts.map((text) => ({
    id: text,
    text,
    change: added.has(text) ? "added" : "existing",
  }));

const readFacts = (): readonly string[] => {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "[]",
    );
    return Array.isArray(saved)
      ? saved
          .filter(
            (fact): fact is string =>
              typeof fact === "string" && fact.length <= MAX_LENGTH,
          )
          .slice(-MAX_FACTS)
      : [];
  } catch {
    return [];
  }
};

/** The facts as stored now, which another tab may have changed. */
const currentFacts = () =>
  [...new Set([...readFacts(), ...pending])].slice(-MAX_FACTS);

const save = (
  facts: readonly string[],
  added: ReadonlySet<string>,
  additions: readonly string[] = [],
) => {
  loaded = true;
  deleteFailed = false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(facts));
    pending = [];
  } catch {
    pending = [...pending, ...additions].filter((fact) => facts.includes(fact));
    deleteFailed =
      additions.length === 0 &&
      readFacts().some((fact) => !facts.includes(fact));
  }
  memories = toChips(currentFacts(), added);
  for (const listener of listeners) listener();
};

const addedFacts = () =>
  new Set(memories.filter((c) => c.change === "added").map((c) => c.text));

export const getRequestFacts = currentFacts;

export const getMemories = () => {
  if (!loaded) {
    loaded = true;
    memories = toChips(readFacts(), new Set());
  }
  return memories;
};

export const remember = (facts: readonly string[]) => {
  const current = currentFacts();
  const known = new Set(current.map((fact) => fact.toLowerCase()));
  const added = facts
    .map((fact) => fact.trim().slice(0, MAX_LENGTH))
    .filter((fact) => {
      const key = fact.toLowerCase();
      return key && !known.has(key) && known.add(key);
    });
  if (added.length === 0) return;
  save([...current, ...added].slice(-MAX_FACTS), new Set(added), added);
};

export const forget = (id: string) =>
  save(
    currentFacts().filter((fact) => fact !== id),
    addedFacts(),
  );

const onStorage = (event: StorageEvent) => {
  if (event.key !== null && event.key !== STORAGE_KEY) return;
  memories = toChips(currentFacts(), addedFacts());
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
};

export const useMemories = () =>
  useSyncExternalStore(subscribe, getMemories, () => EMPTY);

export const useDeleteFailed = () =>
  useSyncExternalStore(
    subscribe,
    () => deleteFailed,
    () => false,
  );
