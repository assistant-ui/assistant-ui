import {
  isModel,
  isQuality,
  isSize,
  MODELS,
  type ModelId,
  type QualityKey,
  type SizeKey,
} from "./models";
import { createStore, useStore } from "./store";

export interface Settings {
  model: ModelId;
  size: SizeKey;
  quality: QualityKey;
}

const KEY = "imageschat.settings";

const defaults: Settings = {
  model: MODELS[0].id,
  size: "square",
  quality: "medium",
};

export const settings = createStore<Settings>(defaults);

export const useSettings = () => useStore(settings);

export function loadSettings() {
  try {
    const saved = JSON.parse(
      window.localStorage.getItem(KEY) ?? "null",
    ) as Partial<Settings> | null;
    if (saved)
      settings.set({
        model: isModel(saved.model) ? saved.model : defaults.model,
        size: isSize(saved.size) ? saved.size : defaults.size,
        quality: isQuality(saved.quality) ? saved.quality : defaults.quality,
      });
  } catch {
    // Unreadable or blocked storage keeps the defaults.
  }
}

export function updateSettings(patch: Partial<Settings>) {
  settings.set((current) => ({ ...current, ...patch }));
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings.get()));
  } catch {
    // The change holds until the page reloads.
  }
}
