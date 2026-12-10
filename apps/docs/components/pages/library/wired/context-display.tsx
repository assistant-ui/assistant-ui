"use client";

import { useState } from "react";
import { ContextDisplayRing } from "@/components/assistant-ui/elements/context-display.aui";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const WINDOW = 128_000;
const RUN_TENTHS = 24;

type Tokens = { input: number; output: number };

/** The system prompt and the turns before this one. */
const EARLIER: Tokens = { input: 9_800, output: 2_400 };

/** A request and what it costs the context window. */
type Task = {
  prompt: string;
  /** What the model is doing while the tokens come in. */
  label: string;
  tokens: Tokens;
  reply: string;
};

const TASKS: readonly Task[] = [
  {
    prompt: "Read the vendor contract",
    label: "Reading vendor-contract.pdf, 38 pages",
    tokens: { input: 41_200, output: 1_100 },
    reply:
      "It renews on 1 March unless cancelled 60 days before. Section 9 caps liability at 12 months of fees.",
  },
  {
    prompt: "Load yesterday's server logs",
    label: "Loading api-2026-12-02.log, 4,312 errors",
    tokens: { input: 58_600, output: 900 },
    reply:
      "Most of the errors are one timeout in the payments service between 02:10 and 02:40.",
  },
  {
    prompt: "Summarize the thread so far",
    label: "Rereading the thread",
    tokens: { input: 600, output: 1_400 },
    reply: "Here is the thread in five lines, with the open questions last.",
  },
];

const taskFor = (prompt: string): Task =>
  TASKS.find((task) => task.prompt === prompt) ?? {
    prompt,
    label: "Writing a reply",
    tokens: { input: 300, output: 700 },
    reply: "Answered. A short exchange like this barely moves the ring.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been sent yet."],
  running: ["Reading", "The ring fills as the request's tokens come in."],
  normal: ["Under 65%", "Usage under 65% of the window stays neutral."],
  warning: ["Warning", "Usage between 65% and 85% of the window turns amber."],
  critical: ["Critical", "Usage above 85% of the window turns red."],
  stopped: [
    "Stopped",
    "The run was stopped, but the tokens read so far still count.",
  ],
} as const;

/** Send requests of different sizes and watch the ring fill as the thread's context is used up. */
export function WiredContextDisplay() {
  const [spent, setSpent] = useState<Tokens>(EARLIER);
  const [run, setRun] = useState<{
    id: number;
    task: Task;
    stoppedAt: number | null;
  } | null>(null);
  const tick = useTicks(
    run !== null && run.stoppedAt === null,
    100,
    run?.id,
    RUN_TENTHS,
  );
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && tick < RUN_TENTHS;
  const progress = run ? Math.min((run.stoppedAt ?? tick) / RUN_TENTHS, 1) : 0;
  const now: Tokens = {
    input: spent.input + Math.round((run?.task.tokens.input ?? 0) * progress),
    output:
      spent.output + Math.round((run?.task.tokens.output ?? 0) * progress),
  };
  const percent = ((now.input + now.output) / WINDOW) * 100;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "running"
        : percent > 85
          ? "critical"
          : percent >= 65
            ? "warning"
            : "normal";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={TASKS.map((task) => task.prompt)}
      placeholder="Or ask something short"
      hint="Every request takes room in the model's context. Send a few and watch it fill."
      prompt={run?.task.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        setSpent(now);
        setRun({
          id: (run?.id ?? 0) + 1,
          task: taskFor(prompt),
          stoppedAt: null,
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: tick })
      }
      composerTools={
        <ContextDisplayRing
          modelContextWindow={WINDOW}
          usage={{
            totalTokens: now.input + now.output,
            inputTokens: now.input,
            outputTokens: now.output,
          }}
          side="top"
        />
      }
    >
      {run && (
        <>
          {running ? (
            <p className="text-muted-foreground shimmer text-sm">
              {run.task.label}
            </p>
          ) : (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped ? "Stopped partway through." : run.task.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
