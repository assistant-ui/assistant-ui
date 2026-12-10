"use client";

import { useState } from "react";
import {
  ContextBreakdown,
  type ContextSegment,
} from "@/components/assistant-ui/elements/context-breakdown";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const STEPS = 12;
const LIMIT = 128_000;

const BEFORE: readonly ContextSegment[] = [
  { label: "System prompt", tokens: 1_800, tint: "bg-foreground/45" },
  { label: "Tools", tokens: 4_200, tint: "bg-foreground/25" },
  {
    label: "Attached files",
    tokens: 21_000,
    tint: "bg-blue-500/60 dark:bg-blue-400/60",
  },
  {
    label: "Conversation",
    tokens: 52_600,
    tint: "bg-blue-500 dark:bg-blue-400",
  },
];

/** What the request does to each segment, by label, once it has run. */
type Request = {
  prompt: string;
  label: string;
  after: Record<string, (tokens: number) => number>;
  reply: string;
};

const REQUESTS: readonly Request[] = [
  {
    prompt: "Attach the design doc",
    label: "Reading design.md",
    after: {
      "Attached files": (tokens) => tokens + 38_500,
      Conversation: (tokens) => tokens + 1_500,
    },
    reply: "design.md is attached, as much of it as the window holds.",
  },
  {
    prompt: "Compact the conversation",
    label: "Summarizing 64 messages",
    after: { Conversation: () => 9_400 },
    reply:
      "The first 64 messages are now one summary, and the conversation is down to 9,400 tokens.",
  },
  {
    prompt: "Drop the attached files",
    label: "Removing 3 files",
    after: { "Attached files": () => 0 },
    reply: "The three files are out of the context. Ask for one back by name.",
  },
];

const requestFor = (prompt: string): Request =>
  REQUESTS.find((request) => request.prompt === prompt) ?? {
    prompt,
    label: "Answering",
    after: { Conversation: (tokens) => tokens + 1_300 },
    reply:
      "Answered. The reply adds to the conversation, as far as the window has room.",
  };

const STATUS = {
  idle: ["Waiting", "The context has not changed yet."],
  running: [
    "Running",
    "Each segment moves as the request changes what is in context.",
  ],
  full: [
    "Near the limit",
    "Over 85% of the context is used, so the total turns amber.",
  ],
  done: ["Done", "The breakdown shows what the request added or freed."],
  stopped: [
    "Stopped",
    "The request was stopped partway, and so was the change.",
  ],
} as const;

const sumOf = (
  base: readonly ContextSegment[],
  targets: readonly number[],
  part: (from: number, to: number) => number,
) =>
  base.reduce(
    (sum, segment, index) =>
      sum + part(segment.tokens, targets[index] ?? segment.tokens),
    0,
  );

/** Change what is in the context and watch each segment of the breakdown move. */
export function WiredContextBreakdown() {
  const [base, setBase] = useState<readonly ContextSegment[]>(BEFORE);
  const [run, setRun] = useState<{
    id: number;
    request: Request;
    stopped: boolean;
  } | null>(null);
  const ticks = useTicks(run !== null && !run.stopped, 120, run?.id, STEPS);
  const step = Math.min(ticks, STEPS);
  const running = run !== null && !run.stopped && ticks < STEPS;
  const targets = base.map(
    (segment) =>
      run?.request.after[segment.label]?.(segment.tokens) ?? segment.tokens,
  );
  const grows = sumOf(base, targets, (from, to) => Math.max(to - from, 0));
  const frees = sumOf(base, targets, (from, to) => Math.max(from - to, 0));
  const room = Math.max(
    LIMIT - sumOf(base, targets, (from) => from) + frees,
    0,
  );
  const fit = grows > room ? room / grows : 1;
  const segments = base.map((segment, index) => {
    const wanted = targets[index] ?? segment.tokens;
    const target =
      wanted > segment.tokens
        ? segment.tokens + (wanted - segment.tokens) * fit
        : wanted;
    return {
      ...segment,
      tokens: Math.round(
        segment.tokens + ((target - segment.tokens) * step) / STEPS,
      ),
    };
  });
  const used = segments.reduce((sum, segment) => sum + segment.tokens, 0);
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "running"
        : used / LIMIT > 0.85
          ? "full"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={REQUESTS.map((request) => request.prompt)}
      placeholder="Or ask something"
      hint="Change what is in the context and the breakdown shows where the tokens went."
      prompt={run?.request.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        setBase(segments);
        setRun({
          id: (run?.id ?? 0) + 1,
          request: requestFor(prompt),
          stopped: false,
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run && (
        <>
          <ContextBreakdown segments={segments} limit={LIMIT} />
          {phase === "running" ? (
            <p className="text-muted-foreground text-sm">{run.request.label}</p>
          ) : (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped partway through."
                : run.request.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
