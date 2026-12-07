"use client";

import { useSyncExternalStore } from "react";
import {
  CUSTOM_THEME_KEY,
  DEFAULT_SCALE,
  DEFAULT_THEME_KEY,
  getLibraryTheme,
  LIBRARY_THEMES,
  THEME_SCALES,
  THEME_TOKENS,
  type ThemeColors,
  type ThemeValues,
} from "./themes";

const KEY = "aui-library-theme";
const CUSTOM_KEY = "aui-library-theme-custom";
const CHANGE = "aui-library-theme-change";

// A preview frame is its own document, which hears of a change through `storage`.
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

const memory = new Map<string, string>();

function readItem(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

function writeItem(key: string, value: string) {
  memory.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Blocked storage keeps the value in memory for this page.
  }
  window.dispatchEvent(new Event(CHANGE));
}

const readKey = () => {
  const key = readItem(KEY);
  return key === CUSTOM_THEME_KEY || getLibraryTheme(key)
    ? key!
    : DEFAULT_THEME_KEY;
};

/** The key of the theme the reader picked for every preview. */
export function useLibraryThemeKey() {
  return useSyncExternalStore(subscribe, readKey, () => DEFAULT_THEME_KEY);
}

export function setLibraryThemeKey(key: string) {
  writeItem(KEY, key);
}

const isColors = (value: unknown): value is ThemeColors =>
  typeof value === "object" &&
  value !== null &&
  THEME_TOKENS.every(
    (token) => typeof (value as Record<string, unknown>)[token] === "string",
  );

// A scale the stored theme does not name stays where this site has it.
const readScale = (value: unknown) => {
  const stored =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  return Object.fromEntries(
    THEME_SCALES.map((entry) => {
      const own = stored[entry.key];
      return [entry.key, typeof own === "string" ? own : entry.value];
    }),
  ) as typeof DEFAULT_SCALE;
};

let cache: { raw: string | null; values: ThemeValues } = {
  raw: null,
  values: LIBRARY_THEMES[0],
};

// The reader's own theme starts as a copy of the first one.
function readCustom(): ThemeValues {
  const raw = readItem(CUSTOM_KEY);
  if (raw === cache.raw) return cache.values;
  let values: ThemeValues = LIBRARY_THEMES[0];
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (typeof parsed === "object" && parsed !== null) {
      const { light, dark, scale } = parsed as Record<string, unknown>;
      if (isColors(light) && isColors(dark))
        values = { light, dark, scale: readScale(scale) };
    }
  } catch {
    // An unreadable theme counts as untouched; the next edit replaces it.
  }
  cache = { raw, values };
  return values;
}

/** The reader's own theme. */
export function useCustomTheme() {
  return useSyncExternalStore(subscribe, readCustom, () => LIBRARY_THEMES[0]);
}

export function setCustomTheme({ light, dark, scale }: ThemeValues) {
  writeItem(CUSTOM_KEY, JSON.stringify({ light, dark, scale }));
}
