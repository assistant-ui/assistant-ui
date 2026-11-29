"use client";

import { useAuiState } from "@assistant-ui/react";
import {
  ClockIcon,
  CommandIcon,
  PanelLeftIcon,
  SearchIcon,
  ShareIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  ConnectionState,
  type ConnectionPhase,
} from "@/components/assistant-ui/elements/connection-state";
import { cn } from "@/lib/utils";
import { findOpen, openOverlay } from "./overlays";
import { CHAT_SIDEBAR_ID } from "./sidebar";
import { iconButton } from "./ui";

export function ChatHeader({
  sidebarOpen,
  onToggleSidebar,
}: {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}) {
  const title = useAuiState(
    (s) =>
      s.threads.threadItems.find((item) => item.id === s.threads.mainThreadId)
        ?.title ?? "",
  );
  const empty = useAuiState((s) => s.thread.isEmpty);

  return (
    <header className="relative flex h-12 shrink-0 items-center gap-1 px-3">
      <button
        type="button"
        aria-label={sidebarOpen ? "Hide chats" : "Show chats"}
        aria-expanded={sidebarOpen}
        aria-controls={CHAT_SIDEBAR_ID}
        onClick={onToggleSidebar}
        className={iconButton}
      >
        <PanelLeftIcon />
      </button>
      <h1 className="text-muted-foreground min-w-0 truncate px-1 text-sm">
        {title || "New chat"}
      </h1>
      <span className="flex-1" />
      {!empty && (
        <>
          <button
            type="button"
            aria-label="Find in chat"
            title="Find in chat (⌘F)"
            onClick={() => findOpen.set(true)}
            className={iconButton}
          >
            <SearchIcon />
          </button>
          <button
            type="button"
            aria-label="Chat history"
            onClick={() => openOverlay("history")}
            className={cn(iconButton, "max-sm:hidden")}
          >
            <ClockIcon />
          </button>
          <button
            type="button"
            aria-label="Share chat"
            onClick={() => openOverlay("share")}
            className={iconButton}
          >
            <ShareIcon />
          </button>
        </>
      )}
      <button
        type="button"
        aria-label="Commands"
        title="Commands (⌘K)"
        onClick={() => openOverlay("palette")}
        className={cn(iconButton, "max-sm:hidden")}
      >
        <CommandIcon />
      </button>
      <Connection />
    </header>
  );
}

/** Shows when the browser goes offline, and when it gets back. */
function Connection() {
  const [phase, setPhase] = useState<ConnectionPhase>("online");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const onOffline = () => setPhase("dropped");
    const onOnline = () =>
      setPhase((current) => (current === "online" ? current : "resumed"));
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  useEffect(() => {
    if (phase !== "resumed") return;
    const timer = setTimeout(() => setPhase("online"), 3000);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "reconnecting") return;
    const timer = setTimeout(
      () => setPhase(navigator.onLine ? "resumed" : "dropped"),
      1500,
    );
    return () => clearTimeout(timer);
  }, [phase, attempt]);

  return (
    <ConnectionState
      className="absolute top-full left-1/2 z-20 -translate-x-1/2"
      phase={phase}
      attempt={attempt}
      onRetry={() => {
        setAttempt((count) => count + 1);
        setPhase("reconnecting");
      }}
    />
  );
}
