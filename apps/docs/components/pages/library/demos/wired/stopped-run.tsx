"use client";

import { useState } from "react";
import { StoppedRun } from "@/components/assistant-ui/elements/stopped-run";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

/** A reply, and the word the token limit cuts it at, if it hits one. */
type Answer = { prompt: string; text: string; limit: number | null };

const ANSWERS: readonly Answer[] = [
  {
    prompt: "Explain how drafts are restored",
    text: "The composer reads the draft from the per-thread slot when a thread becomes active, so switching threads mid-edit no longer loses what you typed. The slot is cleared only after a send succeeds, which means a failed send keeps the text too.",
    limit: null,
  },
  {
    prompt: "Write the full migration guide",
    text: "Start by upgrading the core package and its peers together. Then replace every useThreadDraft call with useComposerDraft, which takes the same arguments. Finally delete the hydrate effect from your thread list, since the runtime now restores drafts on its own.",
    limit: 18,
  },
];

const answerFor = (prompt: string): Answer =>
  ANSWERS.find((answer) => answer.prompt === prompt) ?? {
    prompt,
    text: `Here is a longer answer to "${prompt}", written out a word at a time so there is time to stop it partway through.`,
    limit: null,
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  streaming: ["Streaming", "Stop it partway to keep what has arrived."],
  stopped: ["Stopped", "The partial reply stays, with continue or discard."],
  done: ["Done", "The reply finished without being stopped."],
  discarded: ["Discarded", "The partial reply was thrown away."],
} as const;

/** Stop a reply mid-stream, or let one hit its limit, then continue or discard it. */
export function WiredStoppedRun() {
  const [run, setRun] = useState<{
    id: number;
    answer: Answer;
    /** Words already shown before this stretch of streaming. */
    from: number;
    /** The word the limit cuts at, until the reader continues past it. */
    limit: number | null;
    stoppedAt: number | null;
    discarded: boolean;
    /** Counts every stretch of streaming, so a continue starts from zero. */
    stretch: number;
  } | null>(null);
  const words = run ? run.answer.text.split(" ") : [];
  const ticks = useTicks(
    run !== null && run.stoppedAt === null && !run.discarded,
    90,
    run && `${run.id}:${run.stretch}`,
    run ? words.length - run.from : 0,
  );
  const reached = run ? Math.min(run.from + ticks, words.length) : 0;
  const limit = run?.limit ?? null;
  const cut = limit !== null && reached >= limit;
  const count = run?.stoppedAt ?? (cut ? limit : reached);
  const stopped = run !== null && (run.stoppedAt !== null || cut);
  const running =
    run !== null && !stopped && !run.discarded && count < words.length;
  const phase = !run
    ? "idle"
    : run.discarded
      ? "discarded"
      : stopped
        ? "stopped"
        : running
          ? "streaming"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={ANSWERS.map((answer) => answer.prompt)}
      placeholder="Or ask something else"
      hint="Stop a reply partway, or ask for one long enough to hit the limit."
      prompt={run?.answer.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        const answer = answerFor(prompt);
        setRun({
          id: (run?.id ?? 0) + 1,
          answer,
          from: 0,
          limit: answer.limit,
          stoppedAt: null,
          discarded: false,
          stretch: 0,
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: count })
      }
    >
      {run &&
        (phase === "discarded" ? (
          <p className="text-muted-foreground text-sm">
            Discarded the partial reply.
          </p>
        ) : phase === "stopped" ? (
          <StoppedRun
            words={words.slice(0, count)}
            reason={
              run.stoppedAt === null
                ? "hit the 512-token limit"
                : "stopped by you"
            }
            onContinue={() =>
              setRun(
                (current) =>
                  current && {
                    ...current,
                    from: count,
                    limit: null,
                    stoppedAt: null,
                    stretch: current.stretch + 1,
                  },
              )
            }
            onDiscard={() =>
              setRun((current) => current && { ...current, discarded: true })
            }
          />
        ) : (
          <p className="text-sm leading-relaxed">
            {words.slice(0, count).join(" ")}
          </p>
        ))}
    </WiredThread>
  );
}
