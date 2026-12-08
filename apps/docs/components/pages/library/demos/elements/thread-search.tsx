"use client";

import { useState } from "react";
import {
  ThreadSearch,
  type SearchableThread,
} from "@/components/assistant-ui/elements/thread-search";

const THREADS: readonly SearchableThread[] = [
  {
    id: "1",
    title: "Draft restore across threads",
    group: "Today",
    preview: "Clearing the slot on switch",
    pinned: true,
  },
  {
    id: "2",
    title: "Converter drops empty parts",
    group: "Today",
    preview: "Guard added, tests green",
  },
];
export function ThreadSearchLive() {
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState("2");
  const [openId, setOpenId] = useState("2");
  const openThread = THREADS.find((thread) => thread.id === openId);

  return (
    <div className="flex flex-col gap-3">
      <ThreadSearch
        threads={THREADS}
        query={query}
        activeId={activeId}
        onQueryChange={setQuery}
        onActiveChange={setActiveId}
        onSelect={setOpenId}
      />
      <p className="text-foreground/50 text-sm">
        Open thread: {openThread?.title}
      </p>
    </div>
  );
}
const noop = () => {};
const STATE_THREADS: readonly SearchableThread[] = [
  {
    id: "1",
    title: "Draft restore across threads",
    group: "Today",
    preview: "Clearing the slot on switch",
    pinned: true,
  },
  {
    id: "2",
    title: "Converter drops empty parts",
    group: "Today",
    preview: "Guard added, tests green",
  },
  {
    id: "3",
    title: "Elements gap analysis",
    group: "Yesterday",
    preview: "63 candidates, graded",
  },
  {
    id: "4",
    title: "Queue ordering trap",
    group: "Earlier",
    preview: "Direct enqueue overtakes buffered",
  },
];
const handlers = { onQueryChange: noop, onActiveChange: noop, onSelect: noop };
export function ThreadSearchFiltered() {
  return (
    <ThreadSearch
      threads={STATE_THREADS}
      query="draft"
      activeId="1"
      {...handlers}
    />
  );
}

export function ThreadSearchNoMatches() {
  return (
    <ThreadSearch
      threads={STATE_THREADS}
      query="billing webhook"
      activeId="2"
      {...handlers}
    />
  );
}

export function ThreadSearchEmpty() {
  return <ThreadSearch threads={[]} query="" activeId="" {...handlers} />;
}

export function ThreadSearchReadOnly() {
  return <ThreadSearch threads={STATE_THREADS} query="" activeId="3" />;
}

export function ThreadSearchLongTitles() {
  return (
    <ThreadSearch
      threads={[
        {
          id: "1",
          title:
            "Draft restore across threads after a reload on remote thread lists",
          group: "Today",
          preview:
            "Keying the slot by the remote id once it resolves fixes the cause, and a regression test covers it",
          pinned: true,
        },
        {
          id: "2",
          title:
            "Why the converter drops tool calls with an empty args object in streaming mode",
          group: "Today",
          preview:
            "Guard added for empty parts, snapshot tests updated, CI green on all three runtimes",
        },
      ]}
      query=""
      activeId="2"
      {...handlers}
    />
  );
}
