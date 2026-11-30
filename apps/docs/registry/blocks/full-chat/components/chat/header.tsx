"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ClockIcon,
  PanelLeftIcon,
  SearchIcon,
  ShareIcon,
  SquarePenIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  ConnectionState,
  type ConnectionPhase,
} from "@/components/assistant-ui/elements/connection-state";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { step, useVisits } from "../../lib/visits";
import {
  findOpen,
  isPageKey,
  openOverlay,
  openPage,
  showChat,
} from "./overlays";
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
      {!sidebarOpen && <HiddenSidebarNav onToggleSidebar={onToggleSidebar} />}
      <h1
        className={
          title
            ? "text-muted-foreground min-w-0 truncate px-1 text-sm"
            : "sr-only"
        }
      >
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
      <Connection />
    </header>
  );
}

/** What the sidebar's top offers, kept in the header while the sidebar is hidden. */
export function HiddenSidebarNav({
  onToggleSidebar,
}: {
  onToggleSidebar: () => void;
}) {
  const aui = useAui();
  return (
    <>
      <SidebarToggle sidebarOpen={false} onToggleSidebar={onToggleSidebar} />
      <HistoryButtons />
      <TooltipIconButton
        tooltip="New chat (⌘⇧O)"
        aria-label="New chat"
        onClick={() => {
          aui.threads().switchToNewThread();
          showChat();
        }}
      >
        <SquarePenIcon />
      </TooltipIconButton>
    </>
  );
}

/** Back and forward through the chats and pages visited, like a browser's. */
export function HistoryButtons() {
  const aui = useAui();
  const { stack, index } = useVisits();
  const go = (delta: -1 | 1) => {
    const place = step(delta);
    if (!place) return;
    if (place.kind === "page") {
      if (isPageKey(place.key)) openPage(place.key);
      return;
    }
    showChat();
    // A new chat left empty is gone by now, so going back to it opens a fresh one.
    Promise.resolve()
      .then(() => aui.threads().switchToThread(place.id))
      .catch(() => aui.threads().switchToNewThread());
  };
  return (
    <>
      <TooltipIconButton
        tooltip="Back"
        disabled={index <= 0}
        onClick={() => go(-1)}
      >
        <ArrowLeftIcon />
      </TooltipIconButton>
      <TooltipIconButton
        tooltip="Forward"
        disabled={index >= stack.length - 1}
        onClick={() => go(1)}
      >
        <ArrowRightIcon />
      </TooltipIconButton>
    </>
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
