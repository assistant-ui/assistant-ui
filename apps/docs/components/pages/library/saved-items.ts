"use client";

import { useSyncExternalStore } from "react";

export type SavedItem = {
  /** The item's Library page. */
  href: string;
  title: string;
};

const KEY = "aui-library-saved";
const CHANGE = "aui-library-saved-change";
const NONE: readonly SavedItem[] = [];

let cache: { raw: string | null; items: readonly SavedItem[] } = {
  raw: null,
  items: NONE,
};

let remembered: string | null = null;

function read(): readonly SavedItem[] {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    raw = remembered ?? cache.raw;
  }
  if (raw === cache.raw) return cache.items;
  let items: readonly SavedItem[] = NONE;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed))
      items = parsed.filter(
        (entry): entry is SavedItem =>
          typeof entry?.href === "string" && typeof entry?.title === "string",
      );
  } catch {
    // An unreadable list counts as empty; the next save replaces it.
  }
  cache = { raw, items };
  return items;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

const readOnServer = () => NONE;

/** The Library items this browser saved, newest first. */
export function useSavedItems() {
  return useSyncExternalStore(subscribe, read, readOnServer);
}

/** Saves the item, or removes it when it is already saved. */
export function toggleSavedItem(item: SavedItem) {
  const items = read();
  const next = items.some((entry) => entry.href === item.href)
    ? items.filter((entry) => entry.href !== item.href)
    : [item, ...items];
  remembered = JSON.stringify(next);
  try {
    window.localStorage.setItem(KEY, remembered);
  } catch {
    // Blocked storage keeps the list in memory for this page.
  }
  window.dispatchEvent(new Event(CHANGE));
}
