"use client";

import { useState } from "react";
import {
  ComparisonCard,
  type ComparisonOption,
} from "@/components/assistant-ui/elements/comparison-card";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const WEIGH_TENTHS = 18;

/** A choice between options, ending in a pick and the reason for it. */
type Choice = {
  prompt: string;
  traitLabels: readonly string[];
  options: readonly ComparisonOption[];
  recommendedId: string;
  reason: string;
};

const CHOICES: readonly Choice[] = [
  {
    prompt: "Local runtime or external store?",
    traitLabels: ["Streaming", "Multi-thread", "Self-hosted"],
    options: [
      {
        id: "local",
        name: "Local runtime",
        headline: "You own the loop",
        traits: ["Streams", "Multi-thread", "Self-hosted"],
      },
      {
        id: "external",
        name: "External store",
        headline: "Your state is the source",
        traits: ["Streams", "Multi-thread", false],
      },
    ],
    recommendedId: "local",
    reason:
      "You want the runtime to drive streaming and branching, so the local runtime costs you less wiring.",
  },
  {
    prompt: "Postgres or SQLite for this app?",
    traitLabels: ["Concurrent writes", "Zero setup", "Full-text search"],
    options: [
      {
        id: "postgres",
        name: "Postgres",
        headline: "A server you run",
        traits: ["Many writers", false, "tsvector"],
      },
      {
        id: "sqlite",
        name: "SQLite",
        headline: "A file next to the app",
        traits: [false, "One file", "FTS5"],
      },
    ],
    recommendedId: "sqlite",
    reason:
      "One server writes and the data fits on disk, so SQLite does the job with nothing to operate.",
  },
];

const choiceFor = (prompt: string): Choice =>
  CHOICES.find((choice) => choice.prompt === prompt) ?? {
    prompt,
    traitLabels: ["Fits today", "Room to grow"],
    options: [
      {
        id: "a",
        name: "Option A",
        headline: "The simple one",
        traits: ["Yes", false],
      },
      {
        id: "b",
        name: "Option B",
        headline: "The bigger one",
        traits: ["Yes", "Yes"],
      },
    ],
    recommendedId: "a",
    reason: "Both work today; start with the simple one until you outgrow it.",
  };

const STATUS = {
  idle: ["Waiting", "No choice has been asked about yet."],
  weighing: [
    "Weighing",
    "Both options are laid out side by side before a pick.",
  ],
  picked: [
    "Picked",
    "One option is marked as the pick, with the reason under it.",
  ],
  stopped: ["Stopped", "The answer was stopped before a pick was made."],
} as const;

/** Ask which of two options to use and get them side by side with a pick. */
export function WiredComparisonCard() {
  const [run, setRun] = useState<{
    id: number;
    choice: Choice;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    WEIGH_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < WEIGH_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "weighing"
        : "picked";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={CHOICES.map((choice) => choice.prompt)}
      placeholder="Or ask about another choice"
      hint="Ask which of two options to use."
      prompt={run?.choice.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          choice: choiceFor(prompt),
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run && (
        <ComparisonCard
          traitLabels={run.choice.traitLabels}
          options={run.choice.options}
          recommendedId={phase === "picked" ? run.choice.recommendedId : ""}
          reason={
            phase === "picked"
              ? run.choice.reason
              : phase === "stopped"
                ? "Stopped before a pick was made."
                : `Weighing ${run.choice.traitLabels.join(", ").toLowerCase()}.`
          }
        />
      )}
    </WiredThread>
  );
}
