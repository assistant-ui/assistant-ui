"use client";

import { useState } from "react";
import {
  JobProgress,
  type JobStage,
} from "@/components/assistant-ui/elements/job-progress";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const STAGES: readonly JobStage[] = [
  { name: "clone", weight: 1, description: "Fetching the branch" },
  { name: "install", weight: 4, description: "Restoring dependencies" },
  { name: "build", weight: 3, description: "Compiling packages" },
  { name: "test", weight: 2, description: "Running the suite" },
];

const PHASES = [1000, 1000, 1000, 1000, 0] as const;

const ETAS = ["about 4 min", "about 3 min", "about 1 min", "seconds"] as const;

export function JobProgressLive() {
  const { phase, takeOver } = useStoryPhases(PHASES);
  const [cancelledAt, setCancelledAt] = useState<number | undefined>();
  const stageIndex = cancelledAt ?? phase;
  const finished = cancelledAt === undefined && phase === STAGES.length;

  return (
    <JobProgress
      title="Verify the fix on CI"
      stages={STAGES}
      stageIndex={stageIndex}
      stageProgress={0.6}
      eta={ETAS[Math.min(stageIndex, ETAS.length - 1)] ?? "seconds"}
      onCancel={() => {
        takeOver();
        setCancelledAt(phase);
      }}
      outcome={
        cancelledAt !== undefined
          ? {
              status: "cancelled",
              summary: `Cancelled during ${STAGES[cancelledAt]?.name ?? "the run"}.`,
            }
          : finished
            ? {
                status: "partial",
                summary:
                  "Build passed. Tests stopped after the preview timed out.",
              }
            : undefined
      }
      elapsedMs={finished ? 72_000 : undefined}
    />
  );
}

const noop = () => {};

const base = {
  title: "Verify the fix on CI",
  stages: STAGES,
  onCancel: noop,
};

export function JobProgressStarting() {
  return (
    <JobProgress {...base} stageIndex={0} stageProgress={0} eta="about 4 min" />
  );
}

export function JobProgressRunning() {
  return (
    <JobProgress
      {...base}
      stageIndex={2}
      stageProgress={0.4}
      eta="about 1 min"
    />
  );
}

export function JobProgressDone() {
  return (
    <JobProgress
      {...base}
      stageIndex={STAGES.length}
      stageProgress={1}
      eta="seconds"
      outcome={{ status: "success", summary: "All 412 tests passed." }}
      elapsedMs={254_000}
    />
  );
}

export function JobProgressPartial() {
  return (
    <JobProgress
      {...base}
      stageIndex={3}
      stageProgress={0.5}
      eta="seconds"
      outcome={{
        status: "partial",
        summary: "Build passed. Tests stopped after the preview timed out.",
      }}
      elapsedMs={72_000}
    />
  );
}

export function JobProgressFailed() {
  return (
    <JobProgress
      {...base}
      stageIndex={2}
      stageProgress={0.7}
      eta="about 1 min"
      outcome={{
        status: "failed",
        summary:
          "Build failed in packages/react: Cannot find module './runtime/useDraft'.",
      }}
      elapsedMs={98_000}
    />
  );
}

export function JobProgressCancelled() {
  return (
    <JobProgress
      {...base}
      stageIndex={1}
      stageProgress={0.3}
      eta="about 3 min"
      outcome={{ status: "cancelled", summary: "Cancelled during install." }}
      elapsedMs={21_000}
    />
  );
}

export function JobProgressNoCancel() {
  return (
    <JobProgress
      title="Migrate the threads table"
      stages={[
        { name: "snapshot", weight: 1, description: "Taking a snapshot" },
        { name: "copy", weight: 6, description: "Copying 2.4M rows" },
        { name: "swap", weight: 1, description: "Swapping tables" },
      ]}
      stageIndex={1}
      stageProgress={0.25}
      eta="about 12 min"
    />
  );
}
