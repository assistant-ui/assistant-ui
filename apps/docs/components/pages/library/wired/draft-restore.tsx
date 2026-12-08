"use client";

import { useState } from "react";
import { DraftRestore } from "@/components/assistant-ui/elements/draft-restore";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const OPEN_TENTHS = 8;
const REPLY_TENTHS = 18;

/** A thread the reader left with something typed and never sent. */
type Thread = {
  prompt: string;
  title: string;
  draft: string;
  savedAt: string;
  reply: string;
};

const THREADS: readonly Thread[] = [
  {
    prompt: "Open the release thread",
    title: "Release 0.12",
    draft: "Move the changeset check before the build step",
    savedAt: "4 minutes ago",
    reply:
      "Moved it. The changeset check now runs first, so a missing changeset fails in 20 seconds instead of 6 minutes.",
  },
  {
    prompt: "Open the billing bug",
    title: "Billing: double charge on retry",
    draft: "Add an idempotency key to the retry in charge.ts",
    savedAt: "yesterday",
    reply:
      "Added. The retry in charge.ts now sends the same idempotency key as the first attempt, so Stripe drops the duplicate.",
  },
];

const threadFor = (prompt: string): Thread =>
  THREADS.find((thread) => thread.prompt === prompt) ?? {
    prompt,
    title: prompt,
    draft: `Follow up on ${prompt.toLowerCase()}`,
    savedAt: "just now",
    reply: "Followed up. Nothing else was waiting in this thread.",
  };

const STATUS = {
  idle: ["Waiting", "No thread has been opened yet."],
  opening: ["Opening", "The thread loads before anything is offered."],
  offered: [
    "Draft found",
    "The thread had an unsent draft, so it is offered back before anything else.",
  ],
  restored: ["Restored", "The draft was restored and sent as it was left."],
  discarded: [
    "Discarded",
    "The draft was thrown away and the thread is clear.",
  ],
  stopped: ["Stopped", "The reply was stopped before it finished."],
} as const;

/** Open a thread you left mid-sentence, and restore or discard the draft it kept. */
export function WiredDraftRestore() {
  const [run, setRun] = useState<{
    id: number;
    thread: Thread;
    choice: "restored" | "discarded" | null;
    stopped: boolean;
  } | null>(null);
  const restored = run?.choice === "restored";
  const ticks = useTicks(
    run !== null && !run.stopped && run.choice !== "discarded",
    100,
    `${run?.id}-${run?.choice}`,
    restored ? REPLY_TENTHS : OPEN_TENTHS,
  );
  const running =
    run !== null &&
    !run.stopped &&
    run.choice !== "discarded" &&
    ticks < (restored ? REPLY_TENTHS : OPEN_TENTHS);
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : (run.choice ?? (running ? "opening" : "offered"));
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const choose = (choice: "restored" | "discarded") =>
    setRun((current) => current && { ...current, choice });

  return (
    <WiredThread
      starters={THREADS.map((thread) => thread.prompt)}
      placeholder="Or name another thread"
      hint="Open a thread you left with a message half written."
      prompt={
        run?.choice === "restored"
          ? run.thread.draft
          : (run?.thread.prompt ?? null)
      }
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          thread: threadFor(prompt),
          choice: null,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
      aboveComposer={
        run &&
        phase === "offered" && (
          <DraftRestore
            draft={run.thread.draft}
            savedAt={run.thread.savedAt}
            onRestore={() => choose("restored")}
            onDiscard={() => choose("discarded")}
          />
        )
      }
    >
      {run &&
        (phase === "opening" ? (
          <p className="text-muted-foreground text-sm">
            Opening {run.thread.title}
          </p>
        ) : phase === "offered" ? (
          <p className="fade-in animate-in text-sm leading-relaxed duration-500">
            {run.thread.title} is open. You left a message here.
          </p>
        ) : phase === "discarded" ? (
          <p className="text-muted-foreground text-sm">
            Draft discarded. {run.thread.title} is open.
          </p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before it finished.
          </p>
        ) : running ? (
          <p className="text-muted-foreground text-sm">Working on it</p>
        ) : (
          <p className="fade-in animate-in text-sm leading-relaxed duration-500">
            {run.thread.reply}
          </p>
        ))}
    </WiredThread>
  );
}
