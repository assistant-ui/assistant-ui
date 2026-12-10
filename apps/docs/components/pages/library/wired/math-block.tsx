"use client";

import { useState } from "react";
import {
  Frac,
  MathBlock,
  Sub,
  Sup,
  type MathStep,
} from "@/components/assistant-ui/elements/math-block";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const STEP_MS = 900;

/** A question worked through as a short derivation. */
type Working = {
  prompt: string;
  label: string;
  steps: readonly MathStep[];
  reply: string;
};

const WORKINGS: readonly Working[] = [
  {
    prompt: "Where is the logistic curve steepest?",
    label: "derivation",
    steps: [
      {
        expression: (
          <>
            p(x) ={" "}
            <Frac
              over={<>1</>}
              under={
                <>
                  1 + e<Sup>−x</Sup>
                </>
              }
            />
          </>
        ),
        note: "the logistic",
      },
      { expression: <>p′(x) = p(x)·(1 − p(x))</>, note: "its derivative" },
      {
        expression: (
          <>
            max<Sub>x</Sub> p′(x) = 0.25 at x = 0
          </>
        ),
        note: "steepest at the midpoint",
      },
    ],
    reply: "At x = 0, where the slope is 0.25.",
  },
  {
    prompt: "Monthly payment on a $300k loan at 6%",
    label: "amortization",
    steps: [
      {
        expression: (
          <>
            M = P ·{" "}
            <Frac
              over={
                <>
                  r(1 + r)<Sup>n</Sup>
                </>
              }
              under={
                <>
                  (1 + r)<Sup>n</Sup> − 1
                </>
              }
            />
          </>
        ),
        note: "fixed-rate payment",
      },
      { expression: <>r = 0.005, n = 360</>, note: "6% a year, 30 years" },
      { expression: <>M ≈ $1,798.65</>, note: "per month" },
    ],
    reply: "About $1,799 a month, or $347,515 in interest over 30 years.",
  },
];

const workingFor = (prompt: string): Working =>
  WORKINGS.find((working) => working.prompt === prompt) ?? {
    prompt,
    label: "working",
    steps: [
      { expression: <>a² + b² = c²</>, note: "the closest rule I know" },
      { expression: <>c = √(3² + 4²) = 5</>, note: "an example of it" },
    ],
    reply: "I worked a nearby example. Give me numbers for yours.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  working: [
    "Working",
    "Each step appears under the last, with a note on what it does.",
  ],
  done: ["Done", "The derivation is complete and the answer follows it."],
  stopped: ["Stopped", "The working was stopped partway through."],
} as const;

/** Ask a maths question and watch the working appear step by step. */
export function WiredMathBlock() {
  const [run, setRun] = useState<{
    id: number;
    working: Working;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    STEP_MS,
    run?.id,
    (run?.working.steps.length ?? 1) - 1,
  );
  const total = run?.working.steps.length ?? 0;
  const running = run !== null && run.stoppedAt === null && ticks < total - 1;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "working"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={WORKINGS.map((working) => working.prompt)}
      placeholder="Or ask another question"
      hint="Ask something that needs working out."
      prompt={run?.working.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          working: workingFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <MathBlock
            label={run.working.label}
            steps={run.working.steps}
            visibleSteps={Math.min((run.stoppedAt ?? ticks) + 1, total)}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped before the last step."
                : run.working.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
