"use client";

import "@/instrumentation-client";
import { ThemeProvider } from "next-themes";
import { enableHistorySync, NuqsAdapter } from "nuqs/adapters/react";
import { useEffect, type ReactNode } from "react";

if (typeof window !== "undefined") {
  enableHistorySync();
}
import { SearchProvider } from "@/components/shared/search-provider";
import { WebMcpTools } from "@/components/shared/webmcp-tools";
import { Toaster } from "@/components/ui/sonner";
import { useToggleTheme } from "@/hooks/use-toggle-theme";

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return true;
  return target.closest('[role="dialog"]') !== null;
}

function ThemeHotkey() {
  const toggleTheme = useToggleTheme();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key?.toLowerCase() !== "d") return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      toggleTheme();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleTheme]);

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
        <SearchProvider>{children}</SearchProvider>
      </ThemeProvider>

      <WebMcpTools />

      <Toaster position="top-center" />
    </NuqsAdapter>
  );
}
