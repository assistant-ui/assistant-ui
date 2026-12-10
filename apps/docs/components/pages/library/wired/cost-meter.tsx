"use client";

import { useState } from "react";
import {
  CostMeter,
  type CostLine,
} from "@/components/assistant-ui/elements/cost-meter";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TICK_MS = 100;
const RUN_TICKS = 40;
const SESSION_START = 15.64;

type Usage = {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cost: number;
};

type Job = { prompt: string; usage: readonly Usage[]; reply: string };

const JOBS: readonly Job[] = [
  {
    prompt: "Refactor the composer",
    usage: [
      {
        model: "Opus 5",
        inputTokens: 48_200,
        outputTokens: 12_400,
        cost: 1.66,
      },
      {
        model: "Sonnet 5",
        inputTokens: 92_800,
        outputTokens: 21_100,
        cost: 0.86,
      },
      {
        model: "Haiku 4.5",
        inputTokens: 140_000,
        outputTokens: 8_900,
        cost: 0.24,
      },
    ],
    reply:
      "The refactor is done. Most of the cost went to Opus for the planning.",
  },
  {
    prompt: "Summarize this thread",
    usage: [
      {
        model: "Haiku 4.5",
        inputTokens: 18_600,
        outputTokens: 900,
        cost: 0.03,
      },
    ],
    reply: "Summarized in four lines. Haiku was enough for this one.",
  },
  {
    prompt: "Review the whole repo",
    usage: [
      {
        model: "Opus 5",
        inputTokens: 212_000,
        outputTokens: 31_500,
        cost: 5.54,
      },
      {
        model: "Haiku 4.5",
        inputTokens: 604_000,
        outputTokens: 22_000,
        cost: 0.71,
      },
    ],
    reply: "Reviewed 612 files. The notes are grouped by package.",
  },
];

const jobFor = (prompt: string): Job =>
  JOBS.find((job) => job.prompt === prompt) ?? {
    prompt,
    usage: [
      {
        model: "Sonnet 5",
        inputTokens: 6_400,
        outputTokens: 1_200,
        cost: 0.04,
      },
    ],
    reply: "Done. That one was cheap.",
  };

const dollars = (amount: number) => `$${amount.toFixed(2)}`;

const STATUS = {
  idle: ["Waiting", "Nothing has run yet this session."],
  running: ["Running", "The meter counts tokens and cost as the run goes."],
  done: ["Done", "The run's cost is final and added to the session."],
  stopped: ["Stopped", "The meter keeps what the run cost up to the stop."],
} as const;

/** Run a job and watch the meter add up what it costs, per model and for the session. */
export function WiredCostMeter() {
  const [run, setRun] = useState<{
    id: number;
    job: Job;
    /** What the session had cost before this run. */
    before: number;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    TICK_MS,
    run?.id,
    RUN_TICKS,
  );
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < RUN_TICKS;
  const share = Math.min(run?.stoppedAt ?? ticks, RUN_TICKS) / RUN_TICKS;
  const usage = run?.job.usage ?? [];
  const full = usage.reduce((sum, line) => sum + line.cost, 0);
  const spent = full * share;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const lines: CostLine[] = usage.map((line) => ({
    model: line.model,
    inputTokens: Math.round(line.inputTokens * share),
    outputTokens: Math.round(line.outputTokens * share),
    cost: dollars(line.cost * share),
    share: full === 0 ? 0 : line.cost / full,
  }));

  return (
    <WiredThread
      starters={JOBS.map((job) => job.prompt)}
      placeholder="Or ask for something else"
      hint="Run something and the meter shows what it costs as it goes."
      prompt={run?.job.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          job: jobFor(prompt),
          before: run ? run.before + spent : SESSION_START,
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <CostMeter
            runCost={dollars(spent)}
            sessionCost={dollars(run.before + spent)}
            lines={lines}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? `Stopped. It had cost ${dollars(spent)} so far.`
                : run.job.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
