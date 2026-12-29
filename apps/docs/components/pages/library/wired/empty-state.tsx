"use client";

import { useRef, useState } from "react";
import {
  EmptyState,
  EmptyStateComposer,
  EmptyStateGreeting,
  EmptyStateSuggestion,
  EmptyStateSuggestions,
} from "@/components/assistant-ui/elements/empty-state";
import { paper } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { useTicks, useWiredStatus } from "./wired-thread";

const WORD_MS = 90;

/** A suggestion the empty thread offers, and the first reply it gets. */
type Start = { prompt: string; reply: string };

const STARTS: readonly Start[] = [
  {
    prompt: "Explain this repo",
    reply:
      "It is a pnpm monorepo: the runtime lives in packages/core, React bindings in packages/react, and the docs site in apps/docs.",
  },
  {
    prompt: "Find a bug",
    reply:
      "composer-draft.ts clears the draft before the send succeeds, so a failed send loses what you typed.",
  },
  {
    prompt: "Write a migration",
    reply:
      "Added 0007_thread_archived.sql: an archived_at column on threads, nullable, with an index for the sidebar query.",
  },
];

const STATUS = {
  empty: ["Empty", "A new thread greets the reader and offers ways to start."],
  running: [
    "Replying",
    "The empty state gave way to the first message and its reply.",
  ],
  done: [
    "Done",
    "The thread has started. New chat brings the empty state back.",
  ],
} as const;

/** Start a new thread from its empty state and watch it give way to the first reply. */
export function WiredEmptyState() {
  const [run, setRun] = useState<{ id: number; start: Start } | null>(null);
  const runs = useRef(0);
  const words = run?.start.reply.split(" ") ?? [];
  const ticks = useTicks(run !== null, WORD_MS, run?.id, words.length);
  const running = run !== null && ticks < words.length;
  const phase = !run ? "empty" : running ? "running" : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  if (!run) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <EmptyState>
          <EmptyStateGreeting>What are we building?</EmptyStateGreeting>
          <EmptyStateSuggestions>
            {STARTS.map((start, i) => (
              <EmptyStateSuggestion
                key={start.prompt}
                index={i}
                onClick={() => setRun({ id: ++runs.current, start })}
              >
                {start.prompt}
              </EmptyStateSuggestion>
            ))}
          </EmptyStateSuggestions>
          <EmptyStateComposer placeholder="Ask anything" />
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full max-w-md flex-col justify-center gap-5">
      <p
        className={cn(
          paper,
          "max-w-[85%] self-end rounded-2xl px-3.5 py-2 text-sm break-words",
        )}
      >
        {run.start.prompt}
      </p>
      <p className="min-h-16 text-sm leading-relaxed">
        {words.slice(0, Math.min(ticks, words.length)).join(" ")}
      </p>
      {!running && (
        <button
          type="button"
          onClick={() => setRun(null)}
          className="text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground/90 fade-in animate-in self-start rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-500"
        >
          New chat
        </button>
      )}
    </div>
  );
}
