"use client";

import { useState } from "react";
import {
  JobProgress,
  type JobStage,
} from "@/components/assistant-ui/elements/job-progress";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

/** Ticks of 100 ms per unit of stage weight. */
const TENTHS_PER_WEIGHT = 4;

/** A long job the assistant kicks off and reports on. */
type Job = {
  prompt: string;
  title: string;
  stages: readonly JobStage[];
  /** How long the real job would have taken, for the finished summary. */
  elapsedMs: number;
  outcome: { status: "success" | "partial"; summary: string };
};

const JOBS: readonly Job[] = [
  {
    prompt: "Verify the fix on CI",
    title: "Verify the fix on CI",
    stages: [
      { name: "clone", weight: 1, description: "Fetching the branch" },
      { name: "install", weight: 4, description: "Restoring dependencies" },
      { name: "build", weight: 3, description: "Compiling packages" },
      { name: "test", weight: 2, description: "Running the suite" },
    ],
    elapsedMs: 252_000,
    outcome: { status: "success", summary: "Build and all 418 tests passed." },
  },
  {
    prompt: "Reindex the docs search",
    title: "Reindex the docs search",
    stages: [
      { name: "crawl", weight: 3, description: "Reading 1,204 pages" },
      { name: "embed", weight: 4, description: "Embedding chunks" },
      { name: "upload", weight: 1, description: "Swapping the index" },
    ],
    elapsedMs: 168_000,
    outcome: {
      status: "partial",
      summary: "Indexed 1,198 pages. Six timed out and kept their old entries.",
    },
  },
];

const jobFor = (prompt: string): Job =>
  JOBS.find((job) => job.prompt === prompt) ?? {
    prompt,
    title: prompt,
    stages: [
      { name: "prepare", weight: 1 },
      { name: "run", weight: 3 },
      { name: "report", weight: 1 },
    ],
    elapsedMs: 45_000,
    outcome: { status: "success", summary: "Finished without errors." },
  };

const STATUS = {
  idle: ["Waiting", "No job has been started yet."],
  running: [
    "Running",
    "The bar fills by stage weight, with an estimate of what is left.",
  ],
  success: [
    "Succeeded",
    "Every stage finished and the job reports how long it took.",
  ],
  partial: ["Partial", "The job finished, but not everything in it worked."],
  cancelled: ["Cancelled", "The job was cancelled partway through a stage."],
} as const;

/** Start a long job, watch it move through its stages, and cancel it if you like. */
export function WiredJobProgress() {
  const [run, setRun] = useState<{
    id: number;
    job: Job;
    cancelledAt: number | null;
  } | null>(null);
  const tick = useTicks(
    run !== null && run.cancelledAt === null,
    100,
    run?.id,
    (run?.job.stages ?? []).reduce((sum, stage) => sum + stage.weight, 0) *
      TENTHS_PER_WEIGHT,
  );
  const at = run?.cancelledAt ?? tick;
  const stages = run?.job.stages ?? [];
  const totalTenths =
    stages.reduce((sum, stage) => sum + stage.weight, 0) * TENTHS_PER_WEIGHT;
  const running =
    run !== null && run.cancelledAt === null && tick < totalTenths;

  let stageIndex = 0;
  let left = at;
  while (stageIndex < stages.length) {
    const length = (stages[stageIndex]?.weight ?? 0) * TENTHS_PER_WEIGHT;
    if (left < length) break;
    left -= length;
    stageIndex += 1;
  }
  const length = (stages[stageIndex]?.weight ?? 1) * TENTHS_PER_WEIGHT;
  const secondsLeft = Math.ceil(
    ((totalTenths - at) / Math.max(totalTenths, 1)) *
      ((run?.job.elapsedMs ?? 0) / 1000),
  );

  const phase = !run
    ? "idle"
    : run.cancelledAt !== null
      ? "cancelled"
      : running
        ? "running"
        : run.job.outcome.status;
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const cancel = () =>
    setRun((current) => current && { ...current, cancelledAt: tick });

  return (
    <WiredThread
      starters={JOBS.map((job) => job.prompt)}
      placeholder="Or start another job"
      hint="Start a job that takes a few minutes."
      prompt={run?.job.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          job: jobFor(prompt),
          cancelledAt: null,
        })
      }
      onStop={cancel}
    >
      {run && (
        <JobProgress
          title={run.job.title}
          stages={stages}
          stageIndex={stageIndex}
          stageProgress={left / length}
          eta={
            secondsLeft > 60
              ? `about ${Math.ceil(secondsLeft / 60)} min`
              : "seconds"
          }
          {...(running ? { onCancel: cancel } : {})}
          outcome={
            phase === "cancelled"
              ? {
                  status: "cancelled",
                  summary: `Cancelled during ${stages[stageIndex]?.name ?? "the run"}.`,
                }
              : running
                ? undefined
                : run.job.outcome
          }
          elapsedMs={
            running
              ? undefined
              : phase === "cancelled"
                ? (at / totalTenths) * run.job.elapsedMs
                : run.job.elapsedMs
          }
          className="w-full"
        />
      )}
    </WiredThread>
  );
}
