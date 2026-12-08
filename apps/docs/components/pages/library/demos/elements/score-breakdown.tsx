"use client";

import {
  ScoreBreakdown,
  type ScoreCriterion,
} from "@/components/assistant-ui/elements/score-breakdown";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const CRITERIA: readonly ScoreCriterion[] = [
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
];

const PHASES = [600, 600, 0] as const;

export function ScoreBreakdownLive() {
  const { phase } = useStoryPhases(PHASES);

  return (
    <ScoreBreakdown
      verdict="approve"
      total={4.1}
      outOf={5}
      criteria={CRITERIA}
      visibleCount={Math.min(phase + 1, CRITERIA.length)}
    />
  );
}

export function ScoreBreakdownStreaming() {
  return (
    <ScoreBreakdown
      verdict="approve"
      total={4.1}
      outOf={5}
      criteria={CRITERIA}
      visibleCount={1}
    />
  );
}

export function ScoreBreakdownMixed() {
  return (
    <ScoreBreakdown
      verdict="needs changes"
      total={3.1}
      outOf={5}
      criteria={[
        { label: "Fixes the root cause", score: 4, weight: 3 },
        {
          label: "Test coverage",
          score: 2,
          weight: 2,
          note: "No test covers the remote thread case.",
        },
        { label: "Scope discipline", score: 2.5, weight: 1 },
      ]}
      visibleCount={3}
    />
  );
}

export function ScoreBreakdownFailing() {
  return (
    <ScoreBreakdown
      verdict="reject"
      total={1.6}
      outOf={5}
      criteria={[
        {
          label: "Fixes the root cause",
          score: 1,
          weight: 3,
          note: "Hides the symptom with a retry instead of fixing the race.",
        },
        { label: "Test coverage", score: 2, weight: 2 },
        { label: "Scope discipline", score: 2.5, weight: 1 },
      ]}
      visibleCount={3}
    />
  );
}

export function ScoreBreakdownLongCriteria() {
  return (
    <ScoreBreakdown
      verdict="approve"
      total={8.3}
      outOf={10}
      criteria={[
        {
          label:
            "Handles every error path the API documents, including rate limits",
          score: 9,
          weight: 3,
          note: "Retries 429 and 529 with backoff, surfaces 400s to the user, and logs the request id for every failure so support can trace it.",
        },
        {
          label:
            "Keeps the public types backward compatible for existing users",
          score: 7.5,
          weight: 2,
        },
        { label: "Docs", score: 8, weight: 1 },
      ]}
      visibleCount={3}
    />
  );
}
