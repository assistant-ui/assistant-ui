"use client";

import { useState } from "react";
import {
  WebSearch,
  type WebSearchResult,
} from "@/components/assistant-ui/elements/web-search";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const SEARCH_TICKS = 4;
const TICK_MS = 450;

type Search = {
  prompt: string;
  query: string;
  results: readonly WebSearchResult[];
  reply: string;
};

const SEARCHES: readonly Search[] = [
  {
    prompt: "How do I keep drafts between threads?",
    query: "assistant-ui draft persistence",
    results: [
      {
        title: "Persisting composer state across threads",
        domain: "assistant-ui.com",
      },
      { title: "Draft autosave patterns in chat UIs", domain: "patterns.dev" },
      { title: "useSyncExternalStore and derived state", domain: "react.dev" },
    ],
    reply:
      "Keep the draft in the runtime per thread id. The composer restores it when you switch back.",
  },
  {
    prompt: "Is Node 24 an LTS release?",
    query: "node 24 lts date",
    results: [
      { title: "Node.js release schedule", domain: "nodejs.org" },
      { title: "Node.js 24 enters long-term support", domain: "github.com" },
    ],
    reply:
      "Yes. Node 24 became LTS in October 2025 and is supported until April 2028.",
  },
  {
    prompt: "Find the zorblax.config spec",
    query: "zorblax.config specification",
    results: [],
    reply:
      "Nothing came up for zorblax.config. It may be internal to your team.",
  },
];

const searchFor = (prompt: string): Search =>
  SEARCHES.find((search) => search.prompt === prompt) ?? {
    prompt,
    query: prompt.toLowerCase(),
    results: [],
    reply: "The search found nothing I could cite, so I left it there.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been searched yet."],
  searching: ["Searching", "The query is out and sources arrive one by one."],
  done: ["Done", "The search settles on how many sources it read."],
  empty: ["No sources", "The search came back with nothing to read."],
  stopped: ["Stopped", "The search was stopped before it settled."],
} as const;

/** Ask something current, watch the search read its sources, and get the answer. */
export function WiredWebSearch() {
  const [run, setRun] = useState<{
    id: number;
    search: Search;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    TICK_MS,
    run?.id,
    SEARCH_TICKS + (run?.search.results.length ?? 0),
  );
  const count = run?.search.results.length ?? 0;
  const stopped = run !== null && run.stoppedAt !== null;
  const at = run?.stoppedAt ?? ticks;
  const searching = run !== null && !stopped && ticks < SEARCH_TICKS + count;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : searching
        ? "searching"
        : count === 0
          ? "empty"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const shown = Math.min(Math.max(at - SEARCH_TICKS + 1, 0), count);

  return (
    <WiredThread
      starters={SEARCHES.map((search) => search.prompt)}
      placeholder="Or search for something else"
      hint="Ask something the agent has to look up."
      prompt={run?.search.prompt ?? null}
      running={searching}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          search: searchFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <WebSearch
            query={run.search.query}
            results={
              stopped ? run.search.results.slice(0, shown) : run.search.results
            }
            visibleResults={shown}
            searching={searching}
            cycle={run.id}
          />
          {!searching && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? "Stopped before the search finished."
                : run.search.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
