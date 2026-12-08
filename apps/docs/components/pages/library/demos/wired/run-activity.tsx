"use client";

import { useState } from "react";
import {
  RunActivity,
  type RunActivityStatus,
} from "@/components/assistant-ui/elements/run-activity";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const STEP_MS = 900;

type Step = { kind: "commentary" | "tool"; label: string; text: string };

type Task = {
  prompt: string;
  steps: readonly Step[];
  failed?: boolean;
  reply: string;
};

const TASKS: readonly Task[] = [
  {
    prompt: "Fix the failing composer test",
    steps: [
      {
        kind: "commentary",
        label: "Reading the failure",
        text: "I’ll read the failing test first.",
      },
      {
        kind: "tool",
        label: "Reading composer.test.tsx",
        text: "read_file composer.test.tsx",
      },
      {
        kind: "commentary",
        label: "Checking the fix",
        text: "The draft is cleared before send resolves. Moving the reset after it.",
      },
      {
        kind: "tool",
        label: "Running the tests",
        text: "pnpm vitest run composer · 12 passed",
      },
    ],
    reply:
      "Fixed. The draft now clears after the send resolves, and all 12 composer tests pass.",
  },
  {
    prompt: "Why do drafts reset on switch?",
    steps: [
      {
        kind: "tool",
        label: "Searching for useDraft",
        text: "grep useDraft · 4 files",
      },
      {
        kind: "tool",
        label: "Reading thread-list.tsx",
        text: "read_file thread-list.tsx",
      },
      {
        kind: "commentary",
        label: "Found it",
        text: "The list remounts the composer with a new key on every switch.",
      },
    ],
    reply:
      "The thread list remounts the composer with a fresh key, which throws away its state. Keying the draft by thread id keeps it.",
  },
  {
    prompt: "Deploy the docs preview",
    steps: [
      {
        kind: "tool",
        label: "Building the docs",
        text: "next build · compiled in 48s",
      },
      {
        kind: "tool",
        label: "Uploading the build",
        text: "vercel deploy --prebuilt",
      },
    ],
    failed: true,
    reply:
      "The upload was rejected: the Vercel token has expired. Refresh it and I’ll try again.",
  },
];

const taskFor = (prompt: string): Task =>
  TASKS.find((task) => task.prompt === prompt) ?? {
    prompt,
    steps: [
      {
        kind: "commentary",
        label: "Looking into it",
        text: "I’ll look through the repo for this.",
      },
      {
        kind: "tool",
        label: "Searching the repo",
        text: `grep "${prompt}" · 2 files`,
      },
    ],
    reply: "Two files mention it. Neither needs a change.",
  };

const LABELS: Record<RunActivityStatus, string> = {
  running: "Working for",
  "requires-action": "Needs your input",
  complete: "Worked for",
  cancelled: "Stopped after",
  incomplete: "Incomplete",
  error: "Failed after",
};

const STATUS = {
  idle: ["Waiting", "No task has been given yet."],
  running: [
    "Running",
    "The latest step shows under the summary while the run works.",
  ],
  complete: ["Done", "The steps fold away and the answer stays outside them."],
  error: ["Failed", "The run ended on an error. Open the steps to see where."],
  cancelled: [
    "Stopped",
    "The run was stopped, so only the steps so far are kept.",
  ],
} as const;

/** Give the agent a task, watch its steps collect under one summary, and open them after. */
export function WiredRunActivity() {
  const [run, setRun] = useState<{
    id: number;
    task: Task;
    open: boolean;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    STEP_MS,
    run?.id,
    run?.task.steps.length ?? 0,
  );
  const total = run?.task.steps.length ?? 0;
  const shown = Math.min(run?.stoppedAt ?? ticks + 1, total);
  const running = run !== null && run.stoppedAt === null && ticks < total;
  const status = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "cancelled"
      : running
        ? "running"
        : run.task.failed
          ? "error"
          : "complete";
  const [label, note] = STATUS[status];
  const seconds = Math.max(
    1,
    Math.round(((run?.stoppedAt ?? Math.min(ticks, total)) * STEP_MS) / 1000),
  );
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={TASKS.map((task) => task.prompt)}
      placeholder="Or give it another task"
      hint="Give the agent a task with a few steps."
      prompt={run?.task.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          task: taskFor(prompt),
          open: false,
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks + 1 })
      }
    >
      {run && status !== "idle" && (
        <RunActivity
          status={status}
          statusLabel={LABELS[status]}
          durationLabel={`${seconds}s`}
          entries={run.task.steps.slice(0, shown).map((step, index) => ({
            id: `${run.id}-${index}`,
            kind: step.kind,
            label: step.label,
            content:
              step.kind === "tool" ? (
                <span className="text-muted-foreground font-mono text-xs">
                  {step.text}
                </span>
              ) : (
                <p>{step.text}</p>
              ),
          }))}
          open={run.open}
          onOpenChange={(open) =>
            setRun((current) => current && { ...current, open })
          }
          className="w-full"
        >
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.stoppedAt !== null
                ? "Stopped before the task was done."
                : run.task.reply}
            </p>
          )}
        </RunActivity>
      )}
    </WiredThread>
  );
}
