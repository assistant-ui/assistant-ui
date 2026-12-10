"use client";

import { useState } from "react";
import type { DataPoint } from "heat-graph";
import { ActivityGraph } from "@/components/assistant-ui/elements/activity-graph";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const START = new Date(2026, 5, 1);
const DAYS = 182;
const MONTH_DAYS = 30;
const STEP_MS = 450;

const dayAfterStart = (offset: number) =>
  new Date(START.getFullYear(), START.getMonth(), START.getDate() + offset);
const END = dayAfterStart(DAYS - 1);

/** Something counted per day over six months. */
type Series = {
  prompt: string;
  title: string;
  unit: string;
  /** Busy-day peak; weekends run lower. */
  peak: number;
  reply: string;
};

const SERIES: readonly Series[] = [
  {
    prompt: "Show my agent runs this half",
    title: "Agent runs",
    unit: "runs",
    peak: 9,
    reply: "Weekdays carry almost every run; weekends stay quiet.",
  },
  {
    prompt: "How often did I commit?",
    title: "Commits",
    unit: "commits",
    peak: 6,
    reply: "You commit most days, and rarely on weekends.",
  },
];

const seriesFor = (prompt: string): Series =>
  SERIES.find((series) => series.prompt === prompt) ?? {
    prompt,
    title: "Activity",
    unit: "events",
    peak: 4,
    reply: "That is every matching event over six months.",
  };

const pointsFor = (peak: number): DataPoint[] =>
  Array.from({ length: DAYS }, (_, i) => {
    const date = dayAfterStart(i);
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    const wave = Math.abs(Math.sin(i * 0.21)) + Math.abs(Math.cos(i * 0.07));
    const count = weekend
      ? Math.round(wave)
      : Math.round((wave * peak) / 2) + ((i * 7) % 3);
    return { date, count };
  });

const STATUS = {
  idle: ["Waiting", "Nothing has been charted yet."],
  reading: [
    "Reading",
    "Days fill in a month at a time as the history is read.",
  ],
  done: ["Done", "Six months are in, with the total above the grid."],
  stopped: ["Stopped", "Reading was stopped, so later days stay empty."],
} as const;

/** Ask how active something was and watch six months of days fill the grid. */
export function WiredActivityGraph() {
  const [run, setRun] = useState<{
    id: number;
    series: Series;
    stoppedAt: number | null;
  } | null>(null);
  const months = Math.ceil(DAYS / MONTH_DAYS);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    STEP_MS,
    run?.id,
    months,
  );
  const running = run !== null && run.stoppedAt === null && ticks < months;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "reading"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const data = run
    ? pointsFor(run.series.peak).slice(
        0,
        Math.min((run.stoppedAt ?? ticks) * MONTH_DAYS, DAYS),
      )
    : [];
  const total = data.reduce((sum, point) => sum + point.count, 0);

  return (
    <WiredThread
      starters={SERIES.map((series) => series.prompt)}
      placeholder="Or ask about other activity"
      hint="Ask how active something has been."
      prompt={run?.series.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          series: seriesFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <ActivityGraph
            data={data}
            start={START}
            end={END}
            title={run.series.title}
            total={`${total.toLocaleString("en-US")} ${run.series.unit}`}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped before every day was read."
                : run.series.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
