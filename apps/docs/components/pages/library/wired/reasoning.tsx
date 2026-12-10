"use client";

import { useState } from "react";
import {
  ReasoningContent,
  ReasoningRoot,
  ReasoningText,
  ReasoningTrigger,
} from "@/components/assistant-ui/elements/reasoning.aui";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const STEP_MS = 900;

/** A question worth thinking about before answering. */
type Question = {
  prompt: string;
  /** The model's reasoning, one paragraph per step. */
  steps: readonly string[];
  reply: string;
};

const QUESTIONS: readonly Question[] = [
  {
    prompt: "Why is the search route slow on first load?",
    steps: [
      "The first request after a deploy takes 2.1s, later ones take 180ms, so the cost is in startup.",
      "The embedding model is loaded inside the handler, so every cold instance reads 90 MB from disk before it answers.",
      "Caching the top queries would hide it for common searches but not for new ones.",
      "Moving the model load to module scope fixes every cold start at once.",
    ],
    reply:
      "The embedding model loads inside the handler, so each cold start reads 90 MB first. Load it at module scope and the first request drops to about 300ms.",
  },
  {
    prompt: "Should we split the settings page?",
    steps: [
      "The page has 14 sections and 3 of them get 80% of the visits: profile, billing and API keys.",
      "Splitting all 14 into routes adds navigation for sections people open once.",
      "Pulling the 3 busy sections into tabs keeps the rest on one long page.",
    ],
    reply:
      "Split out profile, billing and API keys as tabs and keep the other 11 sections on one page. Those three get 80% of the visits.",
  },
];

const questionFor = (prompt: string): Question =>
  QUESTIONS.find((question) => question.prompt === prompt) ?? {
    prompt,
    steps: [
      "The question is short, so the answer should be too.",
      "Nothing in the thread so far changes it.",
    ],
    reply: "Here is the short answer, with the reasoning folded above it.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  thinking: [
    "Thinking",
    "The reasoning streams into a held-open panel that follows the newest line.",
  ],
  answered: [
    "Answered",
    "The reasoning folds away with how long it took, and the answer follows.",
  ],
  stopped: [
    "Stopped",
    "The run was stopped mid-thought, so the reasoning ends where it was.",
  ],
} as const;

/** Ask a question, watch the reasoning stream in, and see it fold away above the answer. */
export function WiredReasoning() {
  const [run, setRun] = useState<{
    id: number;
    question: Question;
    /** How many steps had streamed when it was stopped. */
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    STEP_MS,
    run?.id,
    run?.question.steps.length ?? 0,
  );
  const total = run?.question.steps.length ?? 0;
  const stopped = run !== null && run.stoppedAt !== null;
  const thinking = run !== null && !stopped && ticks < total;
  const shown = Math.min(run?.stoppedAt ?? ticks + 1, total);
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : thinking
        ? "thinking"
        : "answered";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={QUESTIONS.map((question) => question.prompt)}
      placeholder="Or ask something else"
      hint="Ask a question and the model thinks it through before it answers."
      prompt={run?.question.prompt ?? null}
      running={thinking}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          question: questionFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks + 1 })
      }
    >
      {run && (
        <>
          <ReasoningRoot key={run.id} streaming={thinking} className="mb-0">
            <ReasoningTrigger
              active={thinking}
              duration={
                thinking ? undefined : Math.round((shown * STEP_MS) / 1000)
              }
            />
            <ReasoningContent aria-busy={thinking}>
              <ReasoningText>
                {run.question.steps.slice(0, shown).map((step) => (
                  <p key={step}>{step}</p>
                ))}
              </ReasoningText>
            </ReasoningContent>
          </ReasoningRoot>
          {!thinking && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped ? "Stopped before answering." : run.question.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
