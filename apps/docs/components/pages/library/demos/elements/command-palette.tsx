"use client";

import { useState } from "react";
import {
  CommandPalette,
  type PaletteCommand,
} from "@/components/assistant-ui/elements/command-palette";

const COMMANDS: readonly PaletteCommand[] = [
  { id: "new", label: "New thread", group: "Thread", keys: ["⌘", "N"] },
  { id: "search", label: "Search threads", group: "Thread", keys: ["⌘", "K"] },
  { id: "model", label: "Switch model", group: "Session", keys: ["⌘", "M"] },
  { id: "stop", label: "Stop the run", group: "Session", keys: ["esc"] },
];
export function CommandPaletteLive() {
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState("new");

  return (
    <CommandPalette
      commands={COMMANDS}
      query={query}
      activeId={activeId}
      onQueryChange={setQuery}
      onActiveChange={setActiveId}
      onRun={setActiveId}
    />
  );
}
const noop = () => {};
const STATE_COMMANDS: readonly PaletteCommand[] = [
  { id: "new", label: "New thread", group: "Thread", keys: ["⌘", "N"] },
  { id: "search", label: "Search threads", group: "Thread", keys: ["⌘", "K"] },
  {
    id: "share",
    label: "Share conversation",
    group: "Thread",
    keys: ["⌘", "S"],
  },
  { id: "model", label: "Switch model", group: "Session", keys: ["⌘", "M"] },
  { id: "stop", label: "Stop the run", group: "Session", keys: ["esc"] },
];
const MORE_COMMANDS: readonly PaletteCommand[] = [
  ...STATE_COMMANDS,
  { id: "rename", label: "Rename thread", group: "Thread", keys: ["⌘", "R"] },
  { id: "archive", label: "Archive thread", group: "Thread", keys: ["⌘", "E"] },
  {
    id: "export",
    label: "Export conversation as Markdown with attachments",
    group: "Thread",
    keys: ["⌘", "⇧", "E"],
  },
  {
    id: "retry",
    label: "Retry last message",
    group: "Session",
    keys: ["⌘", "↵"],
  },
  {
    id: "effort",
    label: "Change reasoning effort",
    group: "Session",
    keys: [],
  },
  {
    id: "theme",
    label: "Toggle dark mode",
    group: "App",
    keys: ["⌘", "⇧", "L"],
  },
  { id: "settings", label: "Open settings", group: "App", keys: ["⌘", ","] },
  { id: "shortcuts", label: "Keyboard shortcuts", group: "App", keys: ["?"] },
];
const handlers = { onQueryChange: noop, onActiveChange: noop, onRun: noop };
export function CommandPaletteFiltered() {
  return (
    <CommandPalette
      commands={STATE_COMMANDS}
      query="thread"
      activeId="search"
      {...handlers}
    />
  );
}

export function CommandPaletteNoMatches() {
  return (
    <CommandPalette
      commands={STATE_COMMANDS}
      query="deploy to staging"
      activeId="new"
      {...handlers}
    />
  );
}

export function CommandPaletteLongList() {
  return (
    <CommandPalette
      commands={MORE_COMMANDS}
      query=""
      activeId="export"
      {...handlers}
    />
  );
}
