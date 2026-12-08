"use client";

import { useState } from "react";
import type { ToolCallMessagePartStatus } from "@assistant-ui/react";
import {
  ToolFallbackArgs,
  ToolFallbackContent,
  ToolFallbackError,
  ToolFallbackResult,
  ToolFallbackRoot,
  ToolFallbackTrigger,
} from "@/components/assistant-ui/elements/tool-fallback.aui";
import {
  ToolGroupContent,
  ToolGroupRoot,
  ToolGroupTrigger,
} from "@/components/assistant-ui/elements/tool-group.aui";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const CALL_MS = 1100;

type Call = {
  toolName: string;
  args: Record<string, unknown>;
  result: unknown;
};

/** A request that takes several tool calls in one turn. */
type Task = { prompt: string; calls: readonly Call[]; reply: string };

const TASKS: readonly Task[] = [
  {
    prompt: "Compare the weather in Paris, Berlin and Oslo",
    calls: [
      {
        toolName: "get_weather",
        args: { location: "Paris" },
        result: { temperature: 18, condition: "Sunny" },
      },
      {
        toolName: "get_weather",
        args: { location: "Berlin" },
        result: { temperature: 13, condition: "Rain" },
      },
      {
        toolName: "get_weather",
        args: { location: "Oslo" },
        result: { temperature: 7, condition: "Cloudy" },
      },
    ],
    reply:
      "Paris is warmest at 18°C and sunny. Berlin has rain at 13°C, Oslo is cloudy at 7°C.",
  },
  {
    prompt: "Find why checkout tests fail",
    calls: [
      {
        toolName: "read_file",
        args: { path: "src/checkout/cart.ts" },
        result: "412 lines",
      },
      {
        toolName: "search_code",
        args: { query: "applyDiscount(" },
        result: { matches: 4, files: ["cart.ts", "cart.test.ts"] },
      },
    ],
    reply:
      "applyDiscount now rounds before tax, and cart.test.ts still expects rounding after. Two assertions need the new totals.",
  },
];

const taskFor = (prompt: string): Task =>
  TASKS.find((task) => task.prompt === prompt) ?? {
    prompt,
    calls: [
      {
        toolName: "search_web",
        args: { query: prompt },
        result: { results: 8 },
      },
      {
        toolName: "fetch_page",
        args: { url: "https://example.com/search" },
        result: "2,140 words",
      },
    ],
    reply: "Searched and read the top page. Here is what it says.",
  };

const STATUS = {
  idle: ["Waiting", "No tools have been called yet."],
  running: [
    "Running",
    "Each call lands in the group as it starts, with a spinner on the group while any runs.",
  ],
  done: [
    "Done",
    "Every call returned, and the group folds them under one line above the answer.",
  ],
  stopped: [
    "Stopped",
    "The run was cancelled, so the call in flight is struck through and the rest never started.",
  ],
} as const;

/** Ask for something that takes several tools, and watch the calls collect in one group. */
export function WiredToolGroup() {
  const [run, setRun] = useState<{
    id: number;
    task: Task;
    /** Which call was running when it was stopped. */
    stoppedAt: number | null;
  } | null>(null);
  const [open, setOpen] = useState<boolean | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    CALL_MS,
    run?.id,
    run?.task.calls.length ?? 0,
  );
  const total = run?.task.calls.length ?? 0;
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < total;
  const current = run?.stoppedAt ?? ticks;
  const calls = run?.task.calls.slice(0, Math.min(current + 1, total)) ?? [];
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const statusOf = (index: number): ToolCallMessagePartStatus =>
    index < current || phase === "done"
      ? { type: "complete" }
      : stopped
        ? { type: "incomplete", reason: "cancelled" }
        : { type: "running" };

  return (
    <WiredThread
      starters={TASKS.map((task) => task.prompt)}
      placeholder="Or ask for something else"
      hint="Ask for something that takes a few tools, and the calls gather in one group."
      prompt={run?.task.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        setOpen(null);
        setRun({
          id: (run?.id ?? 0) + 1,
          task: taskFor(prompt),
          stoppedAt: null,
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <ToolGroupRoot open={open ?? running} onOpenChange={setOpen}>
            <ToolGroupTrigger count={calls.length} active={running} />
            <ToolGroupContent aria-busy={running}>
              {calls.map((call, index) => {
                const status = statusOf(index);
                return (
                  <ToolFallbackRoot key={`${run.id}-${index}`}>
                    <ToolFallbackTrigger
                      toolName={call.toolName}
                      status={status}
                    />
                    <ToolFallbackContent>
                      <ToolFallbackError status={status} />
                      <ToolFallbackArgs
                        argsText={JSON.stringify(call.args, null, 2)}
                      />
                      {status.type === "complete" && (
                        <ToolFallbackResult result={call.result} />
                      )}
                    </ToolFallbackContent>
                  </ToolFallbackRoot>
                );
              })}
            </ToolGroupContent>
          </ToolGroupRoot>
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? "Stopped before every tool had answered."
                : run.task.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
