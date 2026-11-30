import {
  DEFAULT_MODEL,
  DEFAULT_MODELS,
  findModel,
  type ChatModel,
  type Effort,
} from "./models";
import { createStore, useStore } from "./store";

export interface Settings {
  /** The model the next message goes to; always one of `models`. */
  model: string;
  /** The models turned on in settings, in the order they were added. */
  models: ChatModel[];
  effort: Effort;
  temperature: number;
  systemPrompt: string;
  /** Toggles in the settings panel, by key. */
  memory: boolean;
  followUps: boolean;
  timing: boolean;
  sounds: boolean;
}

const KEY = "toolschat.settings";

const defaults: Settings = {
  model: DEFAULT_MODEL.id,
  models: [...DEFAULT_MODELS],
  effort: "medium",
  temperature: 0.7,
  systemPrompt: "",
  memory: true,
  followUps: true,
  timing: false,
  sounds: false,
};

/** Keeps at least one model on, and the chosen model among them. */
function settle(next: Settings): Settings {
  const models =
    Array.isArray(next.models) && next.models.length > 0
      ? next.models
      : [...DEFAULT_MODELS];
  const model = models.some((entry) => entry.id === next.model)
    ? next.model
    : models[0]!.id;
  return { ...next, models, model };
}

function load(): Settings {
  if (typeof window === "undefined") return defaults;
  try {
    const saved = window.localStorage.getItem(KEY);
    return saved ? settle({ ...defaults, ...JSON.parse(saved) }) : defaults;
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
    const next = settle({ ...current, ...patch });
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Private windows can refuse storage; the setting still applies for this visit.
    }
    return next;
  });
}

/** Turns a model on or off; the last one stays on. */
export const modelKey = (model: ChatModel) => `${model.provider}/${model.id}`;

export function toggleModel(model: ChatModel) {
  const { models } = settings.get();
  const key = modelKey(model);
  const on = models.some((entry) => modelKey(entry) === key);
  if (on && models.length === 1) return;
  updateSettings({
    models: on
      ? models.filter((entry) => modelKey(entry) !== key)
      : // One model per id, so the id a message names is one provider's model.
        [...models.filter((entry) => entry.id !== model.id), model],
  });
}

export const resetModels = () =>
  updateSettings({ models: [...DEFAULT_MODELS], model: DEFAULT_MODEL.id });

export const useSettings = () => useStore(settings);

/** The model the next message goes to. */
export function useCurrentModel() {
  const { model, models } = useSettings();
  return findModel(model, models);
}
