"use client";

import { useState } from "react";
import { ArtifactCard } from "@/components/assistant-ui/elements/artifact-card";
import {
  GenerationLoader,
  type GenerationLoaderVariant,
} from "@/components/assistant-ui/elements/loading-state";
import {
  WiredThread,
  useTicks,
  useWiredLook,
  useWiredStatus,
} from "./wired-thread";

const RUN_TENTHS = 32;

const SHAPES: readonly GenerationLoaderVariant[] = [
  "dots",
  "squares",
  "rounded",
];

/** A job with nothing to show until it is finished, which is what the loader is for. */
type Job = {
  prompt: string;
  /** What the loader says while the job runs. */
  label: string;
  reply: string;
  file: { title: string; meta: string };
};

const JOBS: readonly Job[] = [
  {
    prompt: "Export a PDF",
    label: "Exporting 12 pages",
    reply: "The report is exported. Charts are embedded as vectors.",
    file: { title: "Q3 report.pdf", meta: "PDF · 12 pages · 2.1 MB" },
  },
  {
    prompt: "Build a slide deck",
    label: "Building 8 slides",
    reply: "The deck is built from your outline, one slide per section.",
    file: { title: "Launch plan.pptx", meta: "8 slides · 1.4 MB" },
  },
  {
    prompt: "Render logo options",
    label: "Rendering 4 options",
    reply: "Four options rendered. The second keeps the mark you had.",
    file: { title: "Logo options.zip", meta: "4 PNG files · 860 KB" },
  },
];

const jobFor = (prompt: string): Job =>
  JOBS.find((job) => job.prompt === prompt) ?? {
    prompt,
    label: "Generating",
    reply: "Done. Here is what came out of it.",
    file: { title: prompt, meta: "Draft · just now" },
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked for yet."],
  running: [
    "Running",
    "The loader holds the reply's place while the job has nothing to show.",
  ],
  done: ["Done", "The loader gives way to what the job made."],
  stopped: ["Stopped", "The job was stopped, so the loader left with nothing."],
} as const;

/** Send a job, watch the loader hold its place, and get the file it made. */
export function WiredLoadingState() {
  const look = useWiredLook();
  const [run, setRun] = useState<{
    id: number;
    job: Job;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(run !== null && !run.stopped, 100, run?.id, RUN_TENTHS);
  const running = run !== null && !run.stopped && tick < RUN_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={JOBS.map((job) => job.prompt)}
      placeholder="Or ask for something else"
      hint="The loader is for jobs with nothing to show until they finish. Pick one."
      prompt={run?.job.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({ id: (run?.id ?? 0) + 1, job: jobFor(prompt), stopped: false })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "running" ? (
          <GenerationLoader
            label={run.job.label}
            tick={tick}
            variant={SHAPES.find((shape) => shape === look) ?? "dots"}
            className="items-start"
          />
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before anything was made.
          </p>
        ) : (
          <>
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.job.reply}
            </p>
            <ArtifactCard
              title={run.job.file.title}
              meta={run.job.file.meta}
              className="fade-in slide-in-from-bottom-1 animate-in duration-500"
            />
          </>
        ))}
    </WiredThread>
  );
}
