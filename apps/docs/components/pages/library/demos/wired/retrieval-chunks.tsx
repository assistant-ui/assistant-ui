"use client";

import { useState } from "react";
import {
  RetrievalChunks,
  type RetrievalChunk,
} from "@/components/assistant-ui/elements/retrieval-chunks";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const RETRIEVE_TICKS = 3;
const TICK_MS = 500;

type Lookup = {
  prompt: string;
  query: string;
  chunks: readonly RetrievalChunk[];
  reply: string;
};

const LOOKUPS: readonly Lookup[] = [
  {
    prompt: "How does draft restore work?",
    query: "how does draft restore work",
    chunks: [
      {
        id: "c1",
        source: "migration-0.14.md",
        locator: "§ 2",
        score: 0.91,
        text: "The composer owns its draft from 0.14 onward. Parent state that mirrored the draft is no longer read and should be removed.",
      },
      {
        id: "c2",
        source: "composer.tsx",
        locator: "L12–31",
        score: 0.84,
        text: "useDraft(threadId) subscribes to the per-thread draft slot and clears it when the thread changes.",
      },
      {
        id: "c3",
        source: "CHANGELOG.md",
        locator: "0.14.0",
        score: 0.62,
        text: "fix(react-lexical): clear stale drafts on thread switch.",
      },
    ],
    reply:
      "The composer keeps one draft per thread through useDraft, and restores it when you switch back.",
  },
  {
    prompt: "What is our refund window?",
    query: "refund window policy",
    chunks: [
      {
        id: "c1",
        source: "refund-policy.pdf",
        locator: "p. 2",
        score: 0.88,
        text: "Customers may request a full refund within 30 days of purchase. After 30 days, refunds are prorated.",
      },
      {
        id: "c2",
        source: "support-macros.md",
        locator: "§ Refunds",
        score: 0.71,
        text: "For annual plans past 30 days, offer a prorated refund and link the policy.",
      },
    ],
    reply:
      "30 days for a full refund. Annual plans past that get a prorated refund.",
  },
];

const lookupFor = (prompt: string): Lookup =>
  LOOKUPS.find((lookup) => lookup.prompt === prompt) ?? {
    prompt,
    query: prompt.toLowerCase(),
    chunks: [],
    reply: "Nothing in the knowledge base scored high enough to answer from.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  retrieving: [
    "Retrieving",
    "Passages arrive with their source and relevance score.",
  ],
  done: ["Done", "The answer rests on the passages above the threshold."],
  empty: ["No passages", "No passage scored above the threshold."],
  stopped: ["Stopped", "Retrieval was stopped before every passage came back."],
} as const;

/** Ask the knowledge base a question and see the passages the answer is built on. */
export function WiredRetrievalChunks() {
  const [run, setRun] = useState<{
    id: number;
    lookup: Lookup;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    TICK_MS,
    run?.id,
    RETRIEVE_TICKS + (run?.lookup.chunks.length ?? 0),
  );
  const count = run?.lookup.chunks.length ?? 0;
  const stopped = run !== null && run.stoppedAt !== null;
  const retrieving = run !== null && !stopped && ticks < RETRIEVE_TICKS + count;
  const shown = Math.min(
    Math.max((run?.stoppedAt ?? ticks) - RETRIEVE_TICKS + 1, 0),
    count,
  );
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : retrieving
        ? "retrieving"
        : count === 0
          ? "empty"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={LOOKUPS.map((lookup) => lookup.prompt)}
      placeholder="Or ask the knowledge base"
      hint="Ask the knowledge base and see the passages behind the answer."
      prompt={run?.lookup.prompt ?? null}
      running={retrieving}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          lookup: lookupFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <RetrievalChunks
            key={run.id}
            query={run.lookup.query}
            chunks={
              stopped ? run.lookup.chunks.slice(0, shown) : run.lookup.chunks
            }
            visibleCount={shown}
            searching={retrieving && ticks < RETRIEVE_TICKS}
          />
          {!retrieving && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? "Stopped before retrieval finished."
                : run.lookup.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
