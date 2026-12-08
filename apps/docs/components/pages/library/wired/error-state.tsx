"use client";

import { useState } from "react";
import { ErrorState } from "@/components/assistant-ui/elements/error-state";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const RUN_TENTHS = 16;
const RETRY_TENTHS = 16;

/** A job that fails on its first try and works on the retry. */
type Job = {
  prompt: string;
  label: string;
  error: { title: string; detail: string };
  reply: string;
};

const JOBS: readonly Job[] = [
  {
    prompt: "Summarize the whole contract",
    label: "Reading 212 pages",
    error: {
      title: "Generation stopped",
      detail: "The model hit the output limit after 4,096 tokens.",
    },
    reply:
      "The contract runs three years, renews on its own, and either side can leave with 90 days' notice.",
  },
  {
    prompt: "Translate the release notes",
    label: "Translating 14 entries",
    error: {
      title: "Model overloaded",
      detail: "The provider returned 529 three times in a row.",
    },
    reply: "Done. The German notes are in release-notes.de.md, all 14 entries.",
  },
  {
    prompt: "Look up the latest changelog",
    label: "Searching the web",
    error: {
      title: "Search failed",
      detail: "The search tool timed out after 30 seconds.",
    },
    reply:
      "Found it. The latest release adds per-thread drafts and fixes two tool-call bugs.",
  },
];

const jobFor = (prompt: string): Job =>
  JOBS.find((job) => job.prompt === prompt) ?? {
    prompt,
    label: "Working on it",
    error: {
      title: "Something went wrong",
      detail: "The connection dropped before the reply finished.",
    },
    reply: "That worked on the second try. Here is the answer.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  running: ["Running", "The job is working and has not failed yet."],
  failed: ["Failed", "The error says what broke and offers a retry."],
  retrying: ["Retrying", "The same request is sent again."],
  done: ["Recovered", "The retry worked and the reply took the error's place."],
  stopped: ["Stopped", "The run was stopped before it finished."],
} as const;

/** Send a job that fails, retry it, and watch the reply replace the error. */
export function WiredErrorState() {
  const [run, setRun] = useState<{
    id: number;
    job: Job;
    retried: boolean;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run && `${run.id}:${run.retried}`,
    run?.retried ? RETRY_TENTHS : RUN_TENTHS,
  );
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : !run.retried
        ? tick < RUN_TENTHS
          ? "running"
          : "failed"
        : tick < RETRY_TENTHS
          ? "retrying"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={JOBS.map((job) => job.prompt)}
      placeholder="Or ask for something else"
      hint="Every one of these fails the first time. Send one and retry it."
      prompt={run?.job.prompt ?? null}
      running={phase === "running" || phase === "retrying"}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          job: jobFor(prompt),
          retried: false,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "running" ? (
          <ThinkingIndicator label={run.job.label} />
        ) : phase === "failed" || phase === "retrying" ? (
          <ErrorState
            title={run.job.error.title}
            detail={run.job.error.detail}
            retrying={phase === "retrying"}
            onRetry={() =>
              setRun((current) => current && { ...current, retried: true })
            }
          />
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before it finished.
          </p>
        ) : (
          <p className="fade-in animate-in text-sm leading-relaxed duration-500">
            {run.job.reply}
          </p>
        ))}
    </WiredThread>
  );
}
