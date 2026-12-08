"use client";

import { useState } from "react";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const STEP_TENTHS = 14;

type Question = {
  prompt: string;
  /** What the model is doing before it answers, one label per step. */
  steps: readonly string[];
  reply: string;
};

const QUESTIONS: readonly Question[] = [
  {
    prompt: "Why does my draft vanish on reload?",
    steps: [
      "Reading composer.tsx",
      "Searching the issues",
      "Checking the storage adapter",
    ],
    reply:
      "The draft lives in component state, so a reload drops it. Save it through the thread's storage adapter and it comes back on mount.",
  },
  {
    prompt: "Which tests cover thread switching?",
    steps: ["Searching the test files", "Reading thread-list.test.tsx"],
    reply:
      "Two files: thread-list.test.tsx checks the active id, and composer.test.tsx checks that each thread keeps its own draft.",
  },
  {
    prompt: "Is it safe to upgrade to 0.12?",
    steps: [
      "Reading the changelog",
      "Comparing your imports",
      "Checking peer ranges",
    ],
    reply:
      "Yes. None of the exports you import changed, and react 19 is inside the new peer range.",
  },
];

const questionFor = (prompt: string): Question =>
  QUESTIONS.find((question) => question.prompt === prompt) ?? {
    prompt,
    steps: ["Thinking", "Drafting a reply"],
    reply: "Here is a short answer to that.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  thinking: [
    "Thinking",
    "The indicator names each step the model takes before it answers.",
  ],
  done: ["Answered", "The indicator gives way to the reply."],
  stopped: ["Stopped", "The run was stopped before the model answered."],
} as const;

/** Ask a question and watch the indicator name each step before the reply lands. */
export function WiredThinkingIndicator() {
  const [run, setRun] = useState<{
    id: number;
    question: Question;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    (run?.question.steps.length ?? 0) * STEP_TENTHS,
  );
  const steps = run?.question.steps ?? [];
  const running =
    run !== null && !run.stopped && tick < steps.length * STEP_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "thinking"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={QUESTIONS.map((question) => question.prompt)}
      placeholder="Or ask something else"
      hint="Ask a question and the indicator says what the model is doing."
      prompt={run?.question.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          question: questionFor(prompt),
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "thinking" ? (
          <ThinkingIndicator
            label={
              steps[
                Math.min(Math.floor(tick / STEP_TENTHS), steps.length - 1)
              ] ?? "Thinking"
            }
            elapsed={`${(tick / 10).toFixed(1)}s`}
          />
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before an answer.
          </p>
        ) : (
          <p className="fade-in animate-in text-sm leading-relaxed duration-500">
            {run.question.reply}
          </p>
        ))}
    </WiredThread>
  );
}
