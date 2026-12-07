"use client";

import { useState } from "react";
import {
  BackgroundInbox,
  type BackgroundRun,
} from "@/components/assistant-ui/elements/background-inbox";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

/** Each tick stands for a minute of the run. */
const TICK_MS = 500;

type Job = {
  id: string;
  title: string;
  /** The minute it finishes. */
  takes: number;
  failed?: boolean;
  summary: string;
  /** What the agent says when you collect it. */
  detail: string;
};

type Batch = { prompt: string; jobs: readonly Job[] };

const BATCHES: readonly Batch[] = [
  {
    prompt: "Run the nightly checks",
    jobs: [
      {
        id: "tests",
        title: "Full test suite",
        takes: 5,
        summary: "1,204 passed",
        detail: "All 1,204 tests pass, in 4m 51s.",
      },
      {
        id: "visual",
        title: "Visual diffs",
        takes: 8,
        summary: "3 pages changed",
        detail:
          "3 pages look different: pricing, docs home, and the blog index.",
      },
      {
        id: "bundle",
        title: "Bundle size report",
        takes: 11,
        failed: true,
        summary: "build timed out",
        detail:
          "The bundle report timed out while building. The last report was 412 KB.",
      },
    ],
  },
  {
    prompt: "Research three competitors",
    jobs: [
      {
        id: "pricing",
        title: "Compare pricing pages",
        takes: 4,
        summary: "3 plans each",
        detail:
          "All three sell 3 plans. Only one shows prices without a sign-up.",
      },
      {
        id: "changelog",
        title: "Read their changelogs",
        takes: 9,
        summary: "41 releases",
        detail:
          "41 releases this year between them, most of them about search.",
      },
      {
        id: "reviews",
        title: "Sum up their reviews",
        takes: 12,
        summary: "620 reviews",
        detail:
          "Across 620 reviews, people praise speed and complain about support.",
      },
    ],
  },
];

const batchFor = (prompt: string): Batch =>
  BATCHES.find((batch) => batch.prompt === prompt) ?? {
    prompt,
    jobs: [
      {
        id: "one",
        title: prompt,
        takes: 6,
        summary: "done",
        detail: "It finished without problems.",
      },
    ],
  };

const STATUS = {
  idle: ["Waiting", "Nothing is running in the background."],
  running: [
    "Running",
    "The runs carry on while you keep chatting, each with its clock.",
  ],
  ready: ["Ready", "Finished runs wait in the inbox until you collect them."],
  collected: [
    "Collected",
    "A collected run's result comes back into the chat.",
  ],
  stopped: ["Stopped", "Runs still going were stopped and marked as failed."],
} as const;

/** Send work to the background, keep an eye on the inbox, and collect what finishes. */
export function WiredBackgroundInbox() {
  const [run, setRun] = useState<{
    id: number;
    batch: Batch;
    stoppedAt: number | null;
    collected: string | null;
  } | null>(null);
  const jobs = run?.batch.jobs ?? [];
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    TICK_MS,
    run?.id,
    Math.max(0, ...jobs.map((job) => job.takes)),
  );
  const at = run?.stoppedAt ?? ticks;
  const stopped = run !== null && run.stoppedAt !== null;
  const running = !stopped && jobs.some((job) => at < job.takes);
  const collected = jobs.find((job) => job.id === run?.collected);
  const phase = !run
    ? "idle"
    : collected
      ? "collected"
      : stopped
        ? "stopped"
        : running
          ? "running"
          : "ready";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const runs: BackgroundRun[] = jobs.map((job) => {
    const finished = at >= job.takes;
    const elapsed = `${Math.min(at, job.takes)}m`;
    if (finished)
      return {
        id: job.id,
        title: job.title,
        state: job.failed ? "failed" : "ready",
        elapsed,
        summary: job.summary,
      };
    if (stopped)
      return {
        id: job.id,
        title: job.title,
        state: "failed",
        elapsed,
        summary: "stopped",
      };
    return { id: job.id, title: job.title, state: "running", elapsed };
  });

  return (
    <WiredThread
      starters={BATCHES.map((batch) => batch.prompt)}
      placeholder="Or send other work to the background"
      hint="Send work to the background and it reports back to the inbox."
      prompt={run?.batch.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          batch: batchFor(prompt),
          stoppedAt: null,
          collected: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <p className="text-sm leading-relaxed">
            Started {jobs.length} runs. They report back here while you keep
            chatting.
          </p>
          <BackgroundInbox
            runs={runs}
            onCollect={(id) =>
              setRun((current) => current && { ...current, collected: id })
            }
          />
          {collected && (
            <p
              key={collected.id}
              className="fade-in animate-in text-sm leading-relaxed duration-500"
            >
              {at >= collected.takes
                ? collected.detail
                : "Stopped before it finished."}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
