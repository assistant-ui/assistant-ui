import { DEFAULT_MODEL, type Effort } from "./models";
import { createStore, useStore } from "./store";

export interface Settings {
  model: string;
  effort: Effort;
  temperature: number;
  systemPrompt: string;
  /** Toggles in the settings panel, by key. */
  memory: boolean;
  followUps: boolean;
  timing: boolean;
  sounds: boolean;
}

const KEY = "fullchat.settings";

const defaults: Settings = {
  model: DEFAULT_MODEL.id,
  effort: "medium",
  temperature: 0.7,
  systemPrompt: "",
  memory: true,
  followUps: true,
  timing: false,
  sounds: false,
};

function load(): Settings {
  if (typeof window === "undefined") return defaults;
  try {
    const saved = window.localStorage.getItem(KEY);
    return saved ? { ...defaults, ...JSON.parse(saved) } : defaults;
  } catch {
    return defaults;
  }
}

export const settings = createStore<Settings>(defaults);

/** Reads saved settings once the page is in the browser. */
export function loadSettings() {
  settings.set(load());
}

export function updateSettings(patch: Partial<Settings>) {
  settings.set((current) => {
    const next = { ...current, ...patch };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Private windows can refuse storage; the setting still applies for this visit.
    }
    return next;
  });
}

export const useSettings = () => useStore(settings);
