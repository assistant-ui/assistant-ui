"use client";

import { useState } from "react";
import {
  ConversationSearch,
  type SearchHit,
} from "@/components/assistant-ui/elements/conversation-search";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const SEARCH_TENTHS = 6;

/** The earlier messages of this conversation, in order, that the search looks through. */
const MESSAGES: readonly string[] = [
  "Why did the draft survive the thread switch?",
  "The composer reads the draft from a per-thread slot.",
  "Is that slot cleared anywhere?",
  "Only after a send. Clearing the draft on switch fixes it at the source.",
  "What about attachments in the composer?",
  "They live in the same slot, so the same fix covers them.",
  "Add a regression test for draft restore.",
  "Done. The test switches threads twice and checks the composer each time.",
];

const hitsFor = (query: string): SearchHit[] => {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return MESSAGES.flatMap((text, i) => {
    const at = text.toLowerCase().indexOf(needle);
    if (at === -1) return [];
    return [
      {
        id: String(i),
        before: text.slice(0, at),
        match: text.slice(at, at + needle.length),
        after: text.slice(at + needle.length),
        position: Math.round(((i + 0.5) / MESSAGES.length) * 100),
      },
    ];
  });
};

const STARTERS = [
  { prompt: "Where did we talk about the draft?", query: "draft" },
  { prompt: "Find the bit about attachments", query: "attachments" },
] as const;

const STATUS = {
  idle: ["Waiting", "Nothing has been searched for yet."],
  searching: ["Searching", "Looking through the earlier messages."],
  stopped: ["Stopped", "The search was stopped before it finished."],
  found: [
    "Found",
    "Each match is a tick on the rail. Step through them with the arrows.",
  ],
  empty: [
    "No match",
    "Nothing earlier in the conversation matches the search.",
  ],
} as const;

/** Ask where something came up, and step through its matches in the conversation. */
export function WiredConversationSearch() {
  const [run, setRun] = useState<{
    id: number;
    prompt: string;
    query: string;
    activeIndex: number;
    stopped: boolean;
  } | null>(null);
  const ticks = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    SEARCH_TENTHS,
  );
  const running = run !== null && !run.stopped && ticks < SEARCH_TENTHS;
  const hits = run ? hitsFor(run.query) : [];
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "searching"
        : hits.length === 0
          ? "empty"
          : "found";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const update = (patch: Partial<NonNullable<typeof run>>) =>
    setRun((current) => current && { ...current, ...patch });

  return (
    <WiredThread
      starters={STARTERS.map((starter) => starter.prompt)}
      placeholder="Or search for a word"
      hint="Ask where something came up earlier in this conversation."
      prompt={run?.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          prompt,
          query:
            STARTERS.find((starter) => starter.prompt === prompt)?.query ??
            prompt,
          activeIndex: 0,
          stopped: false,
        })
      }
      onStop={() => update({ stopped: true })}
    >
      {run &&
        (phase === "searching" ? (
          <p className="text-muted-foreground text-sm">
            Searching {MESSAGES.length} earlier messages
          </p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before it finished.
          </p>
        ) : (
          <>
            <p className="text-sm leading-relaxed">
              {run.query.trim() === ""
                ? "Type a word to find where it comes up in this conversation."
                : hits.length === 0
                  ? `“${run.query}” does not come up earlier in this conversation.`
                  : `“${run.query}” comes up in ${hits.length} ${hits.length === 1 ? "message" : "messages"}.`}
            </p>
            <ConversationSearch
              query={run.query}
              hits={hits}
              activeIndex={run.activeIndex}
              onQueryChange={(query) => update({ query, activeIndex: 0 })}
              onStep={(delta) =>
                update({
                  activeIndex:
                    hits.length === 0
                      ? 0
                      : (run.activeIndex + delta + hits.length) % hits.length,
                })
              }
              className="fade-in slide-in-from-bottom-1 animate-in w-full duration-500"
            />
          </>
        ))}
    </WiredThread>
  );
}
