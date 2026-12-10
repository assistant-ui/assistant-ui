"use client";

import { useState } from "react";
import {
  Chart,
  type ChartVariant,
} from "@/components/assistant-ui/elements/chart";
import {
  WiredThread,
  useTicks,
  useWiredLook,
  useWiredStatus,
} from "./wired-thread";

const POINT_MS = 160;

const VARIANTS: readonly ChartVariant[] = ["area", "line", "bars"];

/** A metric the assistant charts, point by point as the query returns. */
type Metric = {
  prompt: string;
  label: string;
  /** How the headline reads a point. */
  format: (point: number) => string;
  delta: string;
  points: readonly number[];
  /** Whether a rise is good news. */
  upIsGood: boolean;
  reply: string;
};

const METRICS: readonly Metric[] = [
  {
    prompt: "Chart agent runs this week",
    label: "Runs this week",
    format: String,
    delta: "+34%",
    points: [18, 22, 19, 31, 28, 42, 38, 51, 47, 63, 58, 71, 69, 84, 92],
    upIsGood: true,
    reply: "Runs climbed all week, most after Thursday's release.",
  },
  {
    prompt: "How has p95 latency moved?",
    label: "p95 latency",
    format: (point) => `${point}s`,
    delta: "−18%",
    points: [
      1.6, 1.7, 1.55, 1.62, 1.48, 1.51, 1.4, 1.38, 1.33, 1.29, 1.24, 1.2,
    ],
    upIsGood: false,
    reply: "Down 18% since the cache landed on Monday.",
  },
  {
    prompt: "Tokens per run lately",
    label: "Tokens per run",
    format: (point) => `${point}k`,
    delta: "+9%",
    points: [3.6, 3.7, 3.8, 3.7, 3.9, 4.0, 3.9, 4.1, 4.0, 4.1],
    upIsGood: false,
    reply: "Up 9%, mostly from longer tool outputs.",
  },
];

const metricFor = (prompt: string): Metric =>
  METRICS.find((metric) => metric.prompt === prompt) ?? {
    prompt,
    label: "Daily count",
    format: String,
    delta: "+5%",
    points: [30, 34, 31, 36, 38, 35, 41],
    upIsGood: true,
    reply: "Here is the daily count for the last week.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been charted yet."],
  streaming: ["Streaming", "Points draw in as the query returns them."],
  done: ["Done", "Every point is in, with the change over the period."],
  stopped: ["Stopped", "The query was stopped, so the chart ends early."],
} as const;

/** Ask for a metric and watch its chart draw in point by point. */
export function WiredChart() {
  const look = useWiredLook();
  const [run, setRun] = useState<{
    id: number;
    metric: Metric;
    stoppedAt: number | null;
  } | null>(null);
  const total = run?.metric.points.length ?? 0;
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    POINT_MS,
    run?.id,
    total - 1,
  );
  const running = run !== null && run.stoppedAt === null && ticks < total - 1;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "streaming"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={METRICS.map((metric) => metric.prompt)}
      placeholder="Or ask for another metric"
      hint="Ask how a number has moved."
      prompt={run?.metric.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          metric: metricFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <Chart
            label={run.metric.label}
            value={run.metric.format(
              run.metric.points[
                Math.min((run.stoppedAt ?? ticks) + 1, total) - 1
              ] ?? 0,
            )}
            {...(phase === "done" ? { delta: run.metric.delta } : {})}
            points={run.metric.points}
            visibleCount={Math.min((run.stoppedAt ?? ticks) + 1, total)}
            variant={VARIANTS.find((variant) => variant === look) ?? "area"}
            upIsGood={run.metric.upIsGood}
            className="w-full"
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped before every point came back."
                : run.metric.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
