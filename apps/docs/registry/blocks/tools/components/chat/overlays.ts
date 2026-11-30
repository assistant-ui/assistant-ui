import { WrenchIcon, type LucideIcon } from "lucide-react";
import { createStore, useStore } from "../../lib/store";

export type Overlay = "palette" | "prompts" | "share" | "search" | "history";

/** Which panel is open over the chat. One at a time. */
export const overlay = createStore<Overlay | null>(null);

export const useOverlay = () => useStore(overlay);

export const openOverlay = (name: Overlay) => overlay.set(name);
export const closeOverlay = () => overlay.set(null);

export const openPrompts = () => openOverlay("prompts");

/** Pages shown in place of the chat, opened from the sidebar. */
export const PAGES = [
  { key: "tools", label: "Tools", icon: WrenchIcon },
] as const satisfies readonly {
  key: string;
  label: string;
  icon: LucideIcon;
}[];

export type PageKey = (typeof PAGES)[number]["key"];

export const isPageKey = (value: string): value is PageKey =>
  PAGES.some((entry) => entry.key === value);

/** The page shown in place of the chat, or null for the chat. */
export const page = createStore<PageKey | null>(null);

export const usePage = () => useStore(page);

export function openPage(key: PageKey) {
  closeOverlay();
  page.set(key);
}

export const showChat = () => page.set(null);

/** The tool open in the editor: its id, "new" for a fresh one, or null when closed. */
export const editingTool = createStore<string | null>(null);

export const useEditingTool = () => useStore(editingTool);

/** Opens the Tools page with the editor on a tool, or on a new one. */
export function openToolEditor(id: string = "new") {
  openPage("tools");
  editingTool.set(id);
}

/** The in-chat find bar, opened with ⌘F. */
export const findOpen = createStore(false);
export const useFindOpen = () => useStore(findOpen);
