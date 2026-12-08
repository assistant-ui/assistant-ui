"use client";

import { useState } from "react";
import {
  TraceWaterfall,
  type TraceSpan,
} from "@/components/assistant-ui/elements/trace-waterfall";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TICK_MS = 100;
const RUN_TICKS = 40;

type Trace = {
  prompt: string;
  /** Every span as it ends, in the order they start. */
  spans: readonly TraceSpan[];
  totalMs: number;
  reply: string;
};

const span = (
  id: string,
  name: string,
  depth: number,
  startMs: number,
  durationMs: number,
  status: TraceSpan["status"] = "completed",
): TraceSpan => ({ id, name, depth, startMs, durationMs, status });

const TRACES: readonly Trace[] = [
  {
    prompt: "Why was that reply slow?",
    spans: [
      span("run", "run", 0, 0, 2840),
      span("retrieve", "retrieve", 1, 40, 600),
      span("embed", "embed query", 2, 40, 140),
      span("search", "vector search", 2, 180, 460),
      span("model", "chat.completions", 1, 640, 2060),
      span("tool", "get_weather", 2, 1400, 820),
      span("stream", "stream reply", 1, 2700, 140),
    ],
    totalMs: 2840,
    reply:
      "Most of the 2.8s was the model call, and 820ms of that was waiting on get_weather.",
  },
  {
    prompt: "Trace the failed checkout",
    spans: [
      span("run", "checkout", 0, 0, 1620, "failed"),
      span("cart", "load cart", 1, 20, 180),
      span("tax", "compute tax", 1, 200, 240),
      span("pay", "charge card", 1, 440, 1180, "failed"),
      span("retry", "retry charge", 2, 1020, 600, "failed"),
    ],
    totalMs: 1620,
    reply:
      "The checkout failed at the charge: the payment provider timed out twice.",
  },
];

const traceFor = (prompt: string): Trace =>
  TRACES.find((trace) => trace.prompt === prompt) ?? {
    prompt,
    spans: [
      span("run", "run", 0, 0, 900),
      span("model", "chat.completions", 1, 20, 820),
      span("stream", "stream reply", 1, 840, 60),
    ],
    totalMs: 900,
    reply: "That run took 900ms, nearly all of it in the model call.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been traced yet."],
  running: ["Tracing", "Spans appear as they start and grow until they end."],
  done: ["Done", "Every span has ended, so the slow one stands out."],
  stopped: ["Stopped", "Spans still open when it stopped are cut short."],
} as const;

/** Ask why a run went wrong and watch its trace build span by span. */
export function WiredTraceWaterfall() {
  const [run, setRun] = useState<{
    id: number;
    trace: Trace;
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
  const total = run?.trace.totalMs ?? 0;
  const now = Math.round(
    (total * Math.min(run?.stoppedAt ?? ticks, RUN_TICKS)) / RUN_TICKS,
  );
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const spans = (run?.trace.spans ?? [])
    .filter((item) => item.startMs <= now)
    .map((item): TraceSpan => {
      const ended = now >= item.startMs + item.durationMs;
      return {
        ...item,
        durationMs: Math.min(item.durationMs, now - item.startMs),
        status: ended ? item.status : stopped ? "failed" : "running",
      };
    });

  return (
    <WiredThread
      starters={TRACES.map((trace) => trace.prompt)}
      placeholder="Or ask about another run"
      hint="Ask why a run was slow or failed, and its trace builds as it replays."
      prompt={run?.trace.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          trace: traceFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <TraceWaterfall
            spans={spans}
            totalMs={running || stopped ? now : total}
            visibleCount={spans.length}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped ? "Stopped before the trace finished." : run.trace.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
