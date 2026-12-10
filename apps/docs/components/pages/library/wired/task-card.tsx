"use client";

import { useState } from "react";
import { TaskCard } from "@/components/assistant-ui/elements/task-card";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TICK_MS = 900;

type Task = {
  prompt: string;
  label: string;
  meta: string;
  /** What the task logs, one line per tick. */
  steps: readonly string[];
  result: string;
  failed?: boolean;
  reply: string;
};

const TASKS: readonly Task[] = [
  {
    prompt: "Find unused CSS",
    label: "Find unused CSS",
    meta: "audit",
    steps: [
      "Read 48 stylesheets.",
      "Matched selectors against 212 components.",
      "Listed 37 rules nothing uses.",
    ],
    result: "37 rules are unused, 11 KB in all.",
    reply: "37 CSS rules are unused. Want me to remove them?",
  },
  {
    prompt: "Check the docs for broken links",
    label: "Check docs links",
    meta: "docs",
    steps: [
      "Crawled 140 pages.",
      "Checked 1,284 links.",
      "Found 3 that return 404.",
    ],
    result: "3 links are broken, all on /docs/runtime.",
    reply: "Three links are broken, all on the runtime page. I can fix them.",
  },
  {
    prompt: "Deploy a preview",
    label: "Deploy a preview",
    meta: "deploy",
    steps: [
      "Built the docs app.",
      "Uploaded 312 files.",
      "Health check timed out.",
    ],
    result: "The health check timed out after 30s.",
    failed: true,
    reply: "The deploy failed at the health check. The build itself is fine.",
  },
];

const taskFor = (prompt: string): Task =>
  TASKS.find((task) => task.prompt === prompt) ?? {
    prompt,
    label: prompt,
    meta: "task",
    steps: ["Read the request.", "Did the work.", "Checked the result."],
    result: "Finished without problems.",
    reply: "The task is done.",
  };

const STATUS = {
  idle: ["Waiting", "No task has been started yet."],
  working: [
    "Working",
    "The task runs on its own; open it to read what it has done so far.",
  ],
  done: ["Done", "The card shows how long it took and what came of it."],
  failed: ["Failed", "The task stopped on an error, shown as its result."],
  cancelled: ["Cancelled", "The task was stopped before it finished."],
} as const;

/** Hand off a job, watch the task card work through it, and read its result. */
export function WiredTaskCard() {
  const [run, setRun] = useState<{
    id: number;
    task: Task;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    TICK_MS,
    run?.id,
    (run?.task.steps.length ?? 0) + 1,
  );
  const total = run?.task.steps.length ?? 0;
  const at = run?.stoppedAt ?? ticks;
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks <= total;
  const state = !run
    ? "idle"
    : stopped
      ? "cancelled"
      : running
        ? "working"
        : run.task.failed
          ? "failed"
          : "done";
  const [label, note] = STATUS[state];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={TASKS.map((task) => task.prompt)}
      placeholder="Or hand off another job"
      hint="Hand off a job and it runs as a task you can open."
      prompt={run?.task.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          task: taskFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && state !== "idle" && (
        <>
          <TaskCard
            key={run.id}
            label={run.task.label}
            meta={run.task.meta}
            state={state}
            elapsed={`${Math.floor((Math.min(at, total + 1) * TICK_MS) / 1000)}s`}
            result={
              running
                ? undefined
                : stopped
                  ? `Stopped after ${Math.min(at, total)} of ${total} steps.`
                  : run.task.result
            }
          >
            {run.task.steps.slice(0, Math.min(at, total)).map((step) => (
              <p key={step} className="text-muted-foreground text-xs">
                {step}
              </p>
            ))}
          </TaskCard>
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped ? "Stopped. Nothing was changed." : run.task.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
