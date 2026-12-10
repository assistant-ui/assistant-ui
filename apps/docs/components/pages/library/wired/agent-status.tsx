"use client";

import { useState } from "react";
import {
  AgentStatus,
  type StatusStep,
} from "@/components/assistant-ui/elements/agent-status";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TICK_MS = 500;
const TICKS_PER_STEP = 5;

type Job = {
  prompt: string;
  /** What the agent is doing, in order; the last one is how it ended. */
  steps: readonly StatusStep[];
  reply: string;
};

const JOBS: readonly Job[] = [
  {
    prompt: "Refactor the composer",
    steps: [
      { state: "working", label: "Reading composer.tsx" },
      { state: "working", label: "Splitting the draft store" },
      { state: "working", label: "Running tests" },
      { state: "done", label: "Finished, 3 files changed" },
    ],
    reply: "The draft store is its own module now, and the tests pass.",
  },
  {
    prompt: "Open a pull request",
    steps: [
      { state: "working", label: "Pushing the branch" },
      { state: "waiting", label: "Waiting for CI to start" },
      { state: "working", label: "Writing the description" },
      { state: "done", label: "Pull request opened" },
    ],
    reply: "The pull request is open and CI is running on it.",
  },
  {
    prompt: "Upgrade React",
    steps: [
      { state: "working", label: "Updating 6 packages" },
      { state: "working", label: "Running the build" },
      { state: "failed", label: "Build failed in 2 files" },
    ],
    reply:
      "The build fails in 2 files that still use the old ref callback. Want me to fix them?",
  },
];

const jobFor = (prompt: string): Job =>
  JOBS.find((job) => job.prompt === prompt) ?? {
    prompt,
    steps: [
      { state: "working", label: "Reading the request" },
      { state: "working", label: "Working on it" },
      { state: "done", label: "Finished" },
    ],
    reply: "Done.",
  };

const STATUS = {
  idle: ["Waiting", "The agent has nothing to do yet."],
  working: ["Working", "The pill says what the agent is doing right now."],
  waiting: ["Waiting", "The agent is held up on something outside it."],
  done: ["Done", "The pill settles on how the job ended."],
  failed: ["Failed", "The job ended on an error and the pill says where."],
  stopped: ["Stopped", "The job was stopped before it finished."],
} as const;

/** Give the agent a job and watch its status pill follow along until it ends. */
export function WiredAgentStatus() {
  const [run, setRun] = useState<{
    id: number;
    job: Job;
    stoppedAt: number | null;
  } | null>(null);
  const steps = run?.job.steps ?? [];
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    TICK_MS,
    run?.id,
    (steps.length - 1) * TICKS_PER_STEP,
  );
  const at = run?.stoppedAt ?? ticks;
  const index = Math.min(Math.floor(at / TICKS_PER_STEP), steps.length - 1);
  const step = steps[index];
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && index < steps.length - 1;
  const phase = !run || !step ? "idle" : stopped ? "stopped" : step.state;
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const elapsed = `${Math.floor((at * TICK_MS) / 1000)}s`;

  return (
    <WiredThread
      starters={JOBS.map((job) => job.prompt)}
      placeholder="Or give it another job"
      hint="Give the agent a job and its status follows along."
      prompt={run?.job.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({ id: (run?.id ?? 0) + 1, job: jobFor(prompt), stoppedAt: null })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && step && (
        <>
          {stopped ? (
            <AgentStatus state="failed" label="Stopped" />
          ) : (
            <AgentStatus
              state={step.state}
              label={step.label}
              elapsed={elapsed}
            />
          )}
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? `Stopped while ${step.label.charAt(0).toLowerCase()}${step.label.slice(1)}.`
                : run.job.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
