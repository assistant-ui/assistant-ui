import { useEffect } from "react";
import { createStore, useStore } from "@/registry/blocks/full-chat/lib/store";

const KEY = "fullchat.disabled-tools";

/** The names of the tools turned off; every other tool is on. */
export const disabledTools = createStore<readonly string[]>([]);

let loaded = false;

/** Reads the saved choice once the page is in the browser. */
export function loadToolSettings() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(saved)) {
      disabledTools.set(
        saved.filter((name): name is string => typeof name === "string"),
      );
    }
  } catch {
    disabledTools.set([]);
  }
}

export function isToolEnabled(
  name: string,
  disabled: readonly string[] = disabledTools.get(),
) {
  return !disabled.includes(name);
}

export function setToolEnabled(name: string, on: boolean) {
  disabledTools.set((current) => {
    if (on === isToolEnabled(name, current)) return current;
    const next = on
      ? current.filter((entry) => entry !== name)
      : [...current, name];
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Private windows can refuse storage; the choice still applies for this visit.
    }
    return next;
  });
}

/** The names of the tools turned off, loading the saved choice on first use. */
export function useDisabledTools(): readonly string[] {
  useEffect(loadToolSettings, []);
  return useStore(disabledTools);
}
