"use client";

import { useState } from "react";
import {
  ScoreBreakdown,
  type ScoreCriterion,
} from "@/components/assistant-ui/elements/score-breakdown";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const CRITERION_MS = 700;

/** Something to grade against weighted criteria. */
type Review = {
  prompt: string;
  verdict: string;
  total: number;
  criteria: readonly ScoreCriterion[];
  reply: string;
};

const REVIEWS: readonly Review[] = [
  {
    prompt: "Score PR #412 before I merge",
    verdict: "approve",
    total: 4.1,
    criteria: [
      {
        label: "Fixes the root cause",
        score: 4.5,
        weight: 3,
        note: "Clears the slot at the source rather than at the call site.",
      },
      { label: "Test coverage", score: 4, weight: 2 },
      {
        label: "Scope discipline",
        score: 3,
        weight: 1,
        note: "Carries an unrelated formatting change.",
      },
    ],
    reply: "Approve it, but split the formatting change into its own PR.",
  },
  {
    prompt: "Grade this cover letter",
    verdict: "revise",
    total: 2.9,
    criteria: [
      { label: "Fits the role", score: 3.5, weight: 3 },
      {
        label: "Specific evidence",
        score: 2,
        weight: 2,
        note: "Claims impact but gives no numbers.",
      },
      { label: "Length", score: 3, weight: 1, note: "Two pages; aim for one." },
    ],
    reply: "Revise it: add two numbers and cut it to a page.",
  },
];

const reviewFor = (prompt: string): Review =>
  REVIEWS.find((review) => review.prompt === prompt) ?? {
    prompt,
    verdict: "needs detail",
    total: 3,
    criteria: [
      { label: "Clarity", score: 3, weight: 1 },
      {
        label: "Completeness",
        score: 3,
        weight: 1,
        note: "Paste the full text for a closer read.",
      },
    ],
    reply: "A rough score. Paste the whole thing for a real one.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been scored yet."],
  scoring: ["Scoring", "Criteria are scored one at a time, heaviest first."],
  done: ["Done", "Every criterion is in and the verdict stands."],
  stopped: ["Stopped", "Scoring was stopped, so some criteria are missing."],
} as const;

/** Ask for a review and watch each criterion get scored toward a verdict. */
export function WiredScoreBreakdown() {
  const [run, setRun] = useState<{
    id: number;
    review: Review;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    CRITERION_MS,
    run?.id,
    (run?.review.criteria.length ?? 0) - 1,
  );
  const total = run?.review.criteria.length ?? 0;
  const running = run !== null && run.stoppedAt === null && ticks < total - 1;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "scoring"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={REVIEWS.map((review) => review.prompt)}
      placeholder="Or paste something to score"
      hint="Ask for something to be scored."
      prompt={run?.review.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          review: reviewFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <ScoreBreakdown
            verdict={run.review.verdict}
            total={run.review.total}
            outOf={5}
            criteria={run.review.criteria}
            visibleCount={Math.min((run.stoppedAt ?? ticks) + 1, total)}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped before every criterion was scored."
                : run.review.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
