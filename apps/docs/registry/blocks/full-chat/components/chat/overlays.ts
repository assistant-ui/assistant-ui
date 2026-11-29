import { createStore, useStore } from "../../lib/store";

export type Overlay =
  | "palette"
  | "prompts"
  | "voice"
  | "settings"
  | "share"
  | "search"
  | "history";

/** Which panel is open over the chat. One at a time. */
export const overlay = createStore<Overlay | null>(null);

export const useOverlay = () => useStore(overlay);

export const openOverlay = (name: Overlay) => overlay.set(name);
export const closeOverlay = () => overlay.set(null);

export const openPrompts = () => openOverlay("prompts");
export const openVoice = () => openOverlay("voice");

export const SETTINGS_TABS = [
  { key: "general", label: "General" },
  { key: "model", label: "Model" },
  { key: "usage", label: "Usage" },
  { key: "connectors", label: "Connectors" },
] as const;

export type SettingsTab = (typeof SETTINGS_TABS)[number]["key"];

/** The tab the settings open on. */
export const settingsTab = createStore<SettingsTab>("general");

export function openSettings(tab: SettingsTab = "general") {
  settingsTab.set(tab);
  openOverlay("settings");
}

export const openUsage = () => openSettings("usage");

/** The in-chat find bar, opened with ⌘F. */
export const findOpen = createStore(false);
export const useFindOpen = () => useStore(findOpen);

/** The getting-started tour on the welcome screen: its step, or null when closed. */
export const tourStep = createStore<number | null>(null);
