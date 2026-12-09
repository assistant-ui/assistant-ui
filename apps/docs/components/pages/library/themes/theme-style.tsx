"use client";

import { useCustomTheme, useLibraryThemeKey } from "./theme-store";
import {
  CUSTOM_THEME_KEY,
  DEFAULT_THEME_KEY,
  getLibraryTheme,
  themeFrameCss,
} from "./themes";

/** Dresses the preview frame it is in. `theme` fixes one; otherwise it is the reader's pick. */
export function ThemeStyle({ theme: fixed }: { theme?: string }) {
  const picked = useLibraryThemeKey();
  const custom = useCustomTheme();
  const key = fixed ?? picked;
  if (key === DEFAULT_THEME_KEY) return null;
  const values = key === CUSTOM_THEME_KEY ? custom : getLibraryTheme(key);
  return values ? <style>{themeFrameCss(values)}</style> : null;
}
