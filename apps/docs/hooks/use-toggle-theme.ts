"use client";

import { useTheme } from "next-themes";
import { useCallback } from "react";
import { flushSync } from "react-dom";

/** Switches between light and dark, crossfading the page where the browser supports view transitions. */
export function useToggleTheme() {
  const { resolvedTheme, setTheme } = useTheme();

  return useCallback(() => {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    if (document.startViewTransition) {
      document.startViewTransition(() => flushSync(() => setTheme(next)));
    } else {
      setTheme(next);
    }
  }, [resolvedTheme, setTheme]);
}
