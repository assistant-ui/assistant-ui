import { createStore, useStore } from "./store";

/* How the sidebar lists chats: which are pinned, their order, and which sections are folded. Kept in this browser. */

const KEY = "imageschat.chat-list";

export const SORTS = [
  { key: "recent", label: "Recent activity" },
  { key: "created", label: "Date created" },
  { key: "name", label: "Name" },
] as const;

export type SortKey = (typeof SORTS)[number]["key"];

export const isSort = (value: unknown): value is SortKey =>
  SORTS.some((sort) => sort.key === value);

export type Section = "pinned" | "recents" | "archived" | "settings";

/** The sidebar's width in pixels: where it starts, and how far it can be dragged. */
export const SIDEBAR_WIDTH = { initial: 256, min: 208, max: 420 } as const;

export const clampWidth = (width: number) =>
  Math.round(Math.min(SIDEBAR_WIDTH.max, Math.max(SIDEBAR_WIDTH.min, width)));

export interface ChatListPrefs {
  /** Pinned chat ids. */
  pinned: readonly string[];
  sort: SortKey;
  /** Sections folded shut. */
  collapsed: readonly Section[];
  width: number;
}

const defaults: ChatListPrefs = {
  pinned: [],
  sort: "recent",
  collapsed: ["archived"],
  width: SIDEBAR_WIDTH.initial,
};

const prefs = createStore<ChatListPrefs>(defaults);

export const useChatListPrefs = () => useStore(prefs);

export function loadChatListPrefs() {
  try {
    const saved = JSON.parse(
      window.localStorage.getItem(KEY) ?? "null",
    ) as Partial<ChatListPrefs> | null;
    if (saved) {
      prefs.set({
        pinned: Array.isArray(saved.pinned) ? saved.pinned : defaults.pinned,
        sort: isSort(saved.sort) ? saved.sort : defaults.sort,
        collapsed: Array.isArray(saved.collapsed)
          ? saved.collapsed
          : defaults.collapsed,
        width:
          typeof saved.width === "number"
            ? clampWidth(saved.width)
            : defaults.width,
      });
    }
  } catch {
    // Unreadable or blocked storage keeps the defaults.
  }
}

function update(patch: Partial<ChatListPrefs>) {
  prefs.set((current) => ({ ...current, ...patch }));
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs.get()));
  } catch {
    // The change holds until the page reloads.
  }
}

export function setPinned(id: string, pinned: boolean) {
  const others = prefs.get().pinned.filter((entry) => entry !== id);
  update({ pinned: pinned ? [...others, id] : others });
}

export const setSort = (sort: SortKey) => update({ sort });

export const setSidebarWidth = (width: number) =>
  update({ width: clampWidth(width) });

export function toggleSection(section: Section) {
  const { collapsed } = prefs.get();
  update({
    collapsed: collapsed.includes(section)
      ? collapsed.filter((entry) => entry !== section)
      : [...collapsed, section],
  });
}

/** Newest first; a chat with no time yet counts as newest. */
const newestFirst = (a: number | undefined, b: number | undefined) =>
  (b ?? Number.POSITIVE_INFINITY) === (a ?? Number.POSITIVE_INFINITY)
    ? 0
    : (b ?? Number.POSITIVE_INFINITY) > (a ?? Number.POSITIVE_INFINITY)
      ? 1
      : -1;

export function sortChats<
  T extends {
    title: string;
    at?: number | undefined;
    createdAt?: number | undefined;
  },
>(chats: readonly T[], sort: SortKey): T[] {
  return [...chats].sort((a, b) =>
    sort === "name"
      ? a.title.localeCompare(b.title)
      : sort === "created"
        ? newestFirst(a.createdAt, b.createdAt)
        : newestFirst(a.at, b.at),
  );
}
