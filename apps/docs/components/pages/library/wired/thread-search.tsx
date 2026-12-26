"use client";

import { useState } from "react";
import {
  ThreadSearch,
  type SearchableThread,
} from "@/components/assistant-ui/elements/thread-search";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const OPEN_TENTHS = 8;

const THREADS: readonly SearchableThread[] = [
  {
    id: "draft",
    title: "Draft restore across threads",
    group: "Today",
    preview: "Clearing the slot on switch",
    pinned: true,
  },
  {
    id: "converter",
    title: "Converter drops empty parts",
    group: "Today",
    preview: "Guard added, tests green",
  },
  {
    id: "gap",
    title: "Elements gap analysis",
    group: "Yesterday",
    preview: "63 candidates, graded",
  },
  {
    id: "queue",
    title: "Queue ordering trap",
    group: "Earlier",
    preview: "Direct enqueue overtakes buffered",
  },
];

const STARTERS = [
  { prompt: "Find the converter thread", query: "converter" },
  { prompt: "What did I work on today?", query: "" },
] as const;

const STATUS = {
  idle: ["Waiting", "No thread has been looked for yet."],
  searching: [
    "Searching",
    "Type to filter by title or preview, arrow through, and press Enter or click to open one.",
  ],
  empty: ["No match", "Nothing in the titles or previews matches the search."],
  opening: ["Opening", "The chosen thread is loading."],
  done: ["Opened", "The thread is open where it was left."],
  stopped: ["Stopped", "Opening the thread was stopped."],
} as const;

const matching = (query: string) =>
  THREADS.filter((thread) =>
    `${thread.title} ${thread.preview}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

/** Ask for an old thread, find it in the search, and open it. */
export function WiredThreadSearch() {
  const [run, setRun] = useState<{
    id: number;
    prompt: string;
    query: string;
    activeId: string;
    opened: SearchableThread | null;
    stopped: boolean;
  } | null>(null);
  const opened = run?.opened ?? null;
  const ticks = useTicks(
    opened !== null && !run?.stopped,
    100,
    `${run?.id}-${opened?.id}`,
    OPEN_TENTHS,
  );
  const running = opened !== null && !run?.stopped && ticks < OPEN_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : !opened
        ? matching(run.query).length === 0
          ? "empty"
          : "searching"
        : running
          ? "opening"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const update = (patch: Partial<NonNullable<typeof run>>) =>
    setRun((current) => current && { ...current, ...patch });

  return (
    <WiredThread
      starters={STARTERS.map((starter) => starter.prompt)}
      placeholder="Or name a thread"
      hint="Ask for a thread you worked on and pick it from the search."
      prompt={run?.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        const query =
          STARTERS.find((starter) => starter.prompt === prompt)?.query ??
          prompt;
        setRun({
          id: (run?.id ?? 0) + 1,
          prompt,
          query,
          activeId: matching(query)[0]?.id ?? "",
          opened: null,
          stopped: false,
        });
      }}
      onStop={() => update({ stopped: true })}
    >
      {run &&
        (phase === "searching" || phase === "empty" ? (
          <ThreadSearch
            threads={THREADS}
            query={run.query}
            activeId={run.activeId}
            onQueryChange={(query) =>
              update({ query, activeId: matching(query)[0]?.id ?? "" })
            }
            onActiveChange={(activeId) => update({ activeId })}
            onSelect={(id) =>
              update({
                opened: THREADS.find((thread) => thread.id === id) ?? null,
              })
            }
            className="fade-in slide-in-from-bottom-1 animate-in w-full duration-500"
          />
        ) : phase === "opening" ? (
          <p className="text-muted-foreground text-sm">
            Opening {opened?.title}
          </p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before it opened.
          </p>
        ) : (
          <p className="fade-in animate-in text-sm leading-relaxed duration-500">
            {opened?.title} is open. It ended on “{opened?.preview}”.
          </p>
        ))}
    </WiredThread>
  );
}
