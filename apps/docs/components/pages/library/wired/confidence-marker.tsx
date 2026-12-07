"use client";

import { useState } from "react";
import {
  ConfidenceMarker,
  type ConfidenceClaim,
} from "@/components/assistant-ui/elements/confidence-marker";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const CHECK_TENTHS = 16;

type Question = { prompt: string; claims: readonly ConfidenceClaim[] };

const QUESTIONS: readonly Question[] = [
  {
    prompt: "What changes for drafts in 0.14?",
    claims: [
      {
        id: "1",
        text: "The composer owns its draft from 0.14 onward.",
        confidence: "grounded",
        basis: "migration-0.14.md",
      },
      {
        id: "2",
        text: "Most apps will not need the hydrate effect anymore.",
        confidence: "inferred",
        basis: "from the changed API",
      },
      {
        id: "3",
        text: "Removing it should cut a render on every thread switch.",
        confidence: "uncertain",
        basis: "not measured",
      },
    ],
  },
  {
    prompt: "How fast is the new search index?",
    claims: [
      {
        id: "1",
        text: "A full rebuild takes 1.8 seconds on the docs.",
        confidence: "grounded",
        basis: "bench/search.json",
      },
      {
        id: "2",
        text: "That is fast enough to rebuild on every deploy.",
        confidence: "inferred",
        basis: "from the 5 min deploy budget",
      },
      {
        id: "3",
        text: "Queries should stay under 20 ms.",
        confidence: "uncertain",
        basis: "no query benchmark",
      },
    ],
  },
];

const questionFor = (prompt: string): Question =>
  QUESTIONS.find((question) => question.prompt === prompt) ?? {
    prompt,
    claims: [
      {
        id: "1",
        text: "I could not find a source for that.",
        confidence: "uncertain",
        basis: "no source found",
      },
    ],
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  checking: ["Checking", "The answer is being checked against its sources."],
  answered: [
    "Answered",
    "Each claim is underlined by how sure the model is. Hover one.",
  ],
  inspecting: ["Inspecting", "The basis for the claim shows under the answer."],
  stopped: ["Stopped", "The run was stopped before an answer."],
} as const;

/** Ask a question and hover each claim in the answer to see what backs it. */
export function WiredConfidenceMarker() {
  const [run, setRun] = useState<{
    id: number;
    question: Question;
    stopped: boolean;
  } | null>(null);
  const [hoveredId, setHoveredId] = useState("");
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    CHECK_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < CHECK_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "checking"
        : hoveredId
          ? "inspecting"
          : "answered";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={QUESTIONS.map((question) => question.prompt)}
      placeholder="Or ask something else"
      hint="Ask a question and the answer marks how sure it is of each claim."
      prompt={run?.question.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        setHoveredId("");
        setRun({
          id: (run?.id ?? 0) + 1,
          question: questionFor(prompt),
          stopped: false,
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "checking" ? (
          <ThinkingIndicator label="Checking sources" />
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before an answer.
          </p>
        ) : (
          <ConfidenceMarker
            claims={run.question.claims}
            hoveredId={hoveredId}
            onHover={setHoveredId}
            className="fade-in animate-in duration-500"
          />
        ))}
    </WiredThread>
  );
}
