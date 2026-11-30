"use client";

import {
  createParser,
  createSerializer,
  parseAsString,
  throttle,
  useQueryStates,
} from "nuqs";
import { useCallback, useMemo, useState } from "react";
import { BASE_URL } from "@/lib/constants";
import {
  type CreateTheme,
  DEFAULT_THEME,
  type ThemePreset,
  decodeTheme,
  encodeTheme,
  isDefaultTheme,
  presetById,
  shuffleTheme,
  themeMatchesPreset,
  themesEqual,
} from "./create-theme";
import {
  type CreateItem,
  type CreateItemGroup,
  type LockableKey,
  PREVIEW_ITEM,
  PREVIEW_ITEM_ID,
} from "./create-types";

const CREATE_PATH = "/library/create";
const MAX_HISTORY = 100;
const SHUFFLE_TRIES = 8;

const parseAsTheme = createParser<CreateTheme>({
  parse(query) {
    try {
      return decodeTheme(query);
    } catch {
      return null;
    }
  },
  serialize: encodeTheme,
  eq: themesEqual,
});

const createSearchParams = {
  preset: parseAsString,
  theme: parseAsTheme,
  item: parseAsString,
};

const serialize = createSerializer(createSearchParams);

function themeParams(theme: CreateTheme) {
  if (isDefaultTheme(theme)) return { preset: null, theme: null };
  const preset = themeMatchesPreset(theme);
  return preset ? { preset: preset.id, theme: null } : { preset: null, theme };
}

type History = { entries: CreateTheme[]; index: number };

// A custom color picker reports every step of a drag; those steps share one undo entry.
const sameCustomDraft = (a: CreateTheme, b: CreateTheme) =>
  a.accent.kind === "custom" &&
  b.accent.kind === "custom" &&
  themesEqual({ ...a, accent: b.accent }, b);

export type CreateStateApi = {
  theme: CreateTheme;
  /** The preset the theme matches, or undefined for a custom theme. */
  preset: ThemePreset | undefined;
  setTheme: (patch: Partial<CreateTheme>) => void;
  applyPreset: (id: string) => void;
  /** The item the canvas shows; the Preview page when none is chosen. */
  item: CreateItem;
  setItem: (id: string) => void;
  /** Every item the canvas can show, the Preview page first. */
  items: CreateItem[];
  locks: ReadonlySet<LockableKey>;
  toggleLock: (key: LockableKey) => void;
  shuffle: () => void;
  reset: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  shareUrl: string;
};

export function useCreateState({
  groups,
}: {
  groups: readonly CreateItemGroup[];
}): CreateStateApi {
  const [params, setParams] = useQueryStates(createSearchParams, {
    history: "replace",
    shallow: true,
    limitUrlUpdates: throttle(300),
  });

  const theme = useMemo<CreateTheme>(() => {
    if (params.preset) {
      return presetById(params.preset)?.theme ?? DEFAULT_THEME;
    }
    return params.theme ?? DEFAULT_THEME;
  }, [params.preset, params.theme]);

  const items = useMemo(
    () => [PREVIEW_ITEM, ...groups.flatMap((group) => group.items)],
    [groups],
  );

  const item = useMemo(
    () => items.find((entry) => entry.id === params.item) ?? PREVIEW_ITEM,
    [items, params.item],
  );

  const [history, setHistory] = useState<History>(() => ({
    entries: [theme],
    index: 0,
  }));
  const [locks, setLocks] = useState<ReadonlySet<LockableKey>>(() => new Set());

  const commit = useCallback(
    (next: CreateTheme) => {
      if (themesEqual(next, theme)) return;
      setHistory((current) => {
        const top = current.entries[current.index];
        const keep =
          top && sameCustomDraft(top, next) ? current.index : current.index + 1;
        const entries = [...current.entries.slice(0, keep), next].slice(
          -MAX_HISTORY,
        );
        return { entries, index: entries.length - 1 };
      });
      void setParams(themeParams(next));
    },
    [theme, setParams],
  );

  const setTheme = useCallback(
    (patch: Partial<CreateTheme>) => commit({ ...theme, ...patch }),
    [commit, theme],
  );

  const applyPreset = useCallback(
    (id: string) => {
      const preset = presetById(id);
      if (preset) commit(preset.theme);
    },
    [commit],
  );

  const goTo = useCallback(
    (index: number) => {
      const target = history.entries[index];
      if (!target) return;
      setHistory({ entries: history.entries, index });
      void setParams(themeParams(target));
    },
    [history.entries, setParams],
  );

  const undo = useCallback(() => goTo(history.index - 1), [goTo, history]);
  const redo = useCallback(() => goTo(history.index + 1), [goTo, history]);

  const toggleLock = useCallback((key: LockableKey) => {
    setLocks((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const shuffle = useCallback(() => {
    let next = theme;
    for (let tries = 0; tries < SHUFFLE_TRIES; tries++) {
      next = shuffleTheme(theme, locks, Math.random);
      if (!themesEqual(next, theme)) break;
    }
    commit(next);
  }, [commit, locks, theme]);

  const reset = useCallback(() => commit(DEFAULT_THEME), [commit]);

  const setItem = useCallback(
    (id: string) => {
      const known = items.some((entry) => entry.id === id);
      void setParams({ item: known && id !== PREVIEW_ITEM_ID ? id : null });
    },
    [items, setParams],
  );

  const origin =
    typeof window === "undefined" ? BASE_URL : window.location.origin;
  const shareUrl = serialize(`${origin}${CREATE_PATH}`, {
    ...themeParams(theme),
    item: item.id === PREVIEW_ITEM_ID ? null : item.id,
  });

  return {
    theme,
    preset: themeMatchesPreset(theme),
    setTheme,
    applyPreset,
    item,
    setItem,
    items,
    locks,
    toggleLock,
    shuffle,
    reset,
    undo,
    redo,
    canUndo: history.index > 0,
    canRedo: history.index < history.entries.length - 1,
    shareUrl,
  };
}
