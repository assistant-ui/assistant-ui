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
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { findOpen, openOverlay } from "./overlays";
import { CHAT_SIDEBAR_ID } from "./sidebar";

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
      {!sidebarOpen && (
        <SidebarToggle
          sidebarOpen={sidebarOpen}
          onToggleSidebar={onToggleSidebar}
        />
      )}
      <h1 className="text-muted-foreground min-w-0 truncate px-1 text-sm">
        {title || "New chat"}
      </h1>
      <span className="flex-1" />
      {!empty && (
        <>
          <TooltipIconButton
            tooltip="Find in chat (⌘F)"
            aria-label="Find in chat"
            onClick={() => findOpen.set(true)}
          >
            <SearchIcon />
          </TooltipIconButton>
          <TooltipIconButton
            tooltip="Chat history"
            onClick={() => openOverlay("history")}
            className="max-sm:hidden"
          >
            <ClockIcon />
          </TooltipIconButton>
          <TooltipIconButton
            tooltip="Share chat"
            onClick={() => openOverlay("share")}
          >
            <ShareIcon />
          </TooltipIconButton>
        </>
      )}
      <TooltipIconButton
        tooltip="Commands (⌘K)"
        aria-label="Commands"
        onClick={() => openOverlay("palette")}
        className="max-sm:hidden"
      >
        <CommandIcon />
      </TooltipIconButton>
      <Connection />
    </header>
  );
}

export function SidebarToggle({
  sidebarOpen,
  onToggleSidebar,
}: {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}) {
  return (
    <TooltipIconButton
      tooltip={sidebarOpen ? "Hide chats (⌘B)" : "Show chats (⌘B)"}
      aria-label={sidebarOpen ? "Hide chats" : "Show chats"}
      aria-controls={CHAT_SIDEBAR_ID}
      onClick={onToggleSidebar}
    >
      <PanelLeftIcon />
    </TooltipIconButton>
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
