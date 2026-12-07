"use client";

import { useState } from "react";
import { NumberTicker } from "@/components/assistant-ui/elements/number-ticker";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const STEP_MS = 700;

/** A question answered by one number, counted up as the query scans. */
type Count = {
  prompt: string;
  label: string;
  /** The running total after each batch the query reads; the last is the answer. */
  values: readonly number[];
  reply: string;
};

const COUNTS: readonly Count[] = [
  {
    prompt: "How many signups this week?",
    label: "signups since Monday",
    values: [412, 1306, 2241, 2870, 3184],
    reply: "3,184 signups since Monday, up 18% on last week.",
  },
  {
    prompt: "Count open issues across our repos",
    label: "open issues in 6 repos",
    values: [88, 214, 301, 347],
    reply: "347 open issues. The runtime repo holds 140 of them.",
  },
  {
    prompt: "Tokens used by the eval run",
    label: "tokens generated",
    values: [12847, 14211, 15108, 17318, 17776],
    reply: "The eval run used 17,776 tokens across 40 cases.",
  },
];

const countFor = (prompt: string): Count =>
  COUNTS.find((count) => count.prompt === prompt) ?? {
    prompt,
    label: "matching rows",
    values: [96, 318, 524],
    reply: "524 rows match. Ask me to break them down.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been counted yet."],
  counting: ["Counting", "The total rolls up as each batch of rows is read."],
  done: ["Done", "The number settles on the final count."],
  stopped: ["Stopped", "The count was stopped, so the number is a partial."],
} as const;

/** Ask for a count and watch the number roll up while the query scans. */
export function WiredNumberTicker() {
  const [run, setRun] = useState<{
    id: number;
    count: Count;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    STEP_MS,
    run?.id,
    (run?.count.values.length ?? 1) - 1,
  );
  const last = (run?.count.values.length ?? 1) - 1;
  const step = Math.min(run?.stoppedAt ?? ticks, last);
  const running = run !== null && run.stoppedAt === null && ticks < last;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "counting"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={COUNTS.map((count) => count.prompt)}
      placeholder="Or ask for another count"
      hint="Ask a question whose answer is one number."
      prompt={run?.count.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          count: countFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <NumberTicker
            value={run.count.values[step] ?? 0}
            label={
              phase === "stopped"
                ? `${run.count.label} so far`
                : run.count.label
            }
            className="items-start"
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped partway, so that is not the full count."
                : run.count.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
