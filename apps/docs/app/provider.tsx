"use client";

import "@/instrumentation-client";
import { ThemeProvider, useTheme } from "next-themes";
import { enableHistorySync, NuqsAdapter } from "nuqs/adapters/react";
import { useEffect, type ReactNode } from "react";

if (typeof window !== "undefined") {
  enableHistorySync();
}
import { flushSync } from "react-dom";
import { SearchProvider } from "@/components/shared/search-provider";
import { WebMcpTools } from "@/components/shared/webmcp-tools";
import { Toaster } from "@/components/ui/sonner";

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return true;
  return target.closest('[role="dialog"]') !== null;
}

function ThemeHotkey() {
  const { setTheme, resolvedTheme } = useTheme();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key?.toLowerCase() !== "d") return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      const next = resolvedTheme === "dark" ? "light" : "dark";
      if (document.startViewTransition) {
        document.startViewTransition(() => flushSync(() => setTheme(next)));
      } else {
        setTheme(next);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [resolvedTheme, setTheme]);

  return null;
}

/**
 * A smooth scroll keeps the destination it started with, so a link opened in a
 * new page misses its section when content above it settles on the way. The
 * first jump is instant; interaction turns smooth scrolling on.
 */
function SmoothScroll() {
  useEffect(() => {
    const enable = () => {
      document.documentElement.classList.add("scroll-smooth");
      window.removeEventListener("click", enable, true);
      window.removeEventListener("keydown", enable, true);
    };
    window.addEventListener("click", enable, true);
    window.addEventListener("keydown", enable, true);
    return () => {
      window.removeEventListener("click", enable, true);
      window.removeEventListener("keydown", enable, true);
    };
  }, []);

  return null;
}

export function Provider({ children }: { children: ReactNode }) {
  return (
    <NuqsAdapter>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <ThemeHotkey />
        <SmoothScroll />
        <SearchProvider>{children}</SearchProvider>
      </ThemeProvider>

      <WebMcpTools />

      <Toaster position="top-center" />
    </NuqsAdapter>
  );
}
