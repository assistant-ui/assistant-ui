import {
  BookOpenIcon,
  BrainIcon,
  CommandIcon,
  CpuIcon,
  FlagIcon,
  GaugeIcon,
  ImagesIcon,
  StoreIcon,
  Settings2Icon,
  UserIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";
import { createStore, useStore } from "../../lib/store";

export type Overlay =
  | "palette"
  | "voice"
  | "share"
  | "search"
  | "history"
  | "dev";

/** Which panel is open over the chat. One at a time. */
export const overlay = createStore<Overlay | null>(null);

export const useOverlay = () => useStore(overlay);

export const openOverlay = (name: Overlay) => overlay.set(name);
export const closeOverlay = () => overlay.set(null);

export const openPrompts = () => openPage("prompts");
export const openVoice = () => openOverlay("voice");

/** Pages shown in place of the chat, opened from the sidebar. */
export const PAGES = [
  { key: "getting-started", label: "Getting started", icon: FlagIcon },
  { key: "profile", label: "Profile", icon: UserIcon },
  { key: "general", label: "General", icon: Settings2Icon },
  { key: "model", label: "Model", icon: CpuIcon },
  { key: "usage", label: "Usage", icon: GaugeIcon },
  { key: "marketplace", label: "Marketplace", icon: StoreIcon },
  { key: "commands", label: "Commands", icon: CommandIcon },
  { key: "prompts", label: "Prompts", icon: BookOpenIcon },
  { key: "memories", label: "Memories", icon: BrainIcon },
  { key: "images", label: "Images", icon: ImagesIcon },
  { key: "tools", label: "Tools", icon: WrenchIcon },
] as const satisfies readonly {
  key: string;
  label: string;
  icon: LucideIcon;
}[];

export type PageKey = (typeof PAGES)[number]["key"];
export type SettingsPageKey = "general" | "model" | "usage" | "marketplace";

export const isPageKey = (value: string): value is PageKey =>
  PAGES.some((entry) => entry.key === value);

/** The page shown in place of the chat, or null for the chat. */
export const page = createStore<PageKey | null>(null);

export const usePage = () => useStore(page);

export function openPage(key: PageKey) {
  closeOverlay();
  page.set(key);
}

export const openSettings = (key: SettingsPageKey = "general") => openPage(key);

export const showChat = () => page.set(null);

export const openUsage = () => openSettings("usage");

export const openDev = () => openOverlay("dev");

/** The in-chat find bar, opened with ⌘F. */
export const findOpen = createStore(false);
export const useFindOpen = () => useStore(findOpen);
